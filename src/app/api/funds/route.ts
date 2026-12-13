import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { handleApiError, logActivity } from "@/lib/api-utils";

const createFundSchema = z.object({
  groupId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(300).optional(),
  targetAmountPaise: z.number().int().nonnegative().default(0),
  ruleType: z.enum(["DAILY", "WEEKLY", "MONTHLY", "FIXED", "CUSTOM"]).default("MONTHLY"),
  defaultContributionPaise: z.number().int().nonnegative().default(0),
  nextDeadline: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const groupId = req.nextUrl.searchParams.get("groupId");

    const memberships = await prisma.groupMember.findMany({
      where: { userId: user.id, isActive: true },
      select: { groupId: true },
    });
    const allowedIds = memberships.map((m) => m.groupId);
    if (groupId && !allowedIds.includes(groupId)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const funds = await prisma.groupFund.findMany({
      where: { groupId: groupId ? groupId : { in: allowedIds } },
      include: {
        group: {
          select: {
            id: true,
            name: true,
            members: {
              where: { isActive: true },
              include: { user: { select: { id: true, name: true, avatarColor: true } } },
            },
          },
        },
        contributions: {
          include: { user: { select: { id: true, name: true, avatarColor: true } } },
          orderBy: { createdAt: "desc" },
        },
        transactions: {
          include: { requestedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = funds.map((f) => {
      const totalContributed = f.contributions.reduce((s, c) => s + c.amountPaise, 0);
      const totalWithdrawn = f.transactions
        .filter((t) => t.type === "WITHDRAWAL_APPROVED" && t.status === "APPROVED")
        .reduce((s, t) => s + t.amountPaise, 0);
      return {
        ...f,
        totalContributedPaise: totalContributed,
        totalWithdrawnPaise: totalWithdrawn,
        virtualBalancePaise: totalContributed - totalWithdrawn,
      };
    });

    return NextResponse.json({ funds: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createFundSchema.parse(body);

    await requireGroupMembership(data.groupId, user.id, false);

    const fund = await prisma.groupFund.create({
      data: {
        groupId: data.groupId,
        name: data.name,
        description: data.description ?? null,
        targetAmountPaise: data.targetAmountPaise,
        ruleType: data.ruleType,
        defaultContributionPaise: data.defaultContributionPaise,
        nextDeadline: data.nextDeadline ? new Date(data.nextDeadline) : null,
        isVirtualLedger: true,
      },
    });

    await logActivity({
      groupId: data.groupId,
      actorId: user.id,
      action: "FUND_CREATED",
      entityType: "GroupFund",
      entityId: fund.id,
      details: { name: data.name, ruleType: data.ruleType },
    });

    return NextResponse.json({ fund }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
