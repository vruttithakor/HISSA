import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { handleApiError, logActivity } from "@/lib/api-utils";

const contributeSchema = z.object({
  amountPaise: z.number().int().positive("Contribution must be greater than ₹0"),
  periodLabel: z.string().trim().min(2).max(60),
  note: z.string().trim().max(200).optional(),
  userId: z.string().optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: fundId } = await context.params;
    const body = await req.json();
    const data = contributeSchema.parse(body);

    const fund = await prisma.groupFund.findUnique({ where: { id: fundId } });
    if (!fund) {
      return NextResponse.json({ error: "Group fund not found" }, { status: 404 });
    }

    await requireGroupMembership(fund.groupId, user.id, false);
    const targetUserId = data.userId || user.id;

    const status =
      fund.defaultContributionPaise > 0 && data.amountPaise > fund.defaultContributionPaise
        ? "OVERPAID"
        : "PAID";

    const contribution = await prisma.$transaction(async (tx) => {
      const c = await tx.contribution.create({
        data: {
          fundId,
          userId: targetUserId,
          amountPaise: data.amountPaise,
          periodLabel: data.periodLabel,
          status,
          paidAt: new Date(),
          note: data.note ?? null,
        },
        include: {
          user: { select: { id: true, name: true, avatarColor: true } },
        },
      });

      await tx.fundTransaction.create({
        data: {
          fundId,
          type: "CONTRIBUTION",
          amountPaise: data.amountPaise,
          description: `${c.user.name} contributed for ${data.periodLabel}`,
          requestedById: targetUserId,
          status: "COMPLETED",
        },
      });

      return c;
    });

    await logActivity({
      groupId: fund.groupId,
      actorId: user.id,
      action: "FUND_CONTRIBUTION_RECORDED",
      entityType: "Contribution",
      entityId: contribution.id,
      details: { amountPaise: data.amountPaise, periodLabel: data.periodLabel },
    });

    return NextResponse.json({ contribution }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
