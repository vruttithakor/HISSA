import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { createGroupSchema } from "@/lib/validation";
import { generateInviteCode, handleApiError, logActivity } from "@/lib/api-utils";
import { getUserDashboardData } from "@/lib/ledger";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await getUserDashboardData(user.id);
    return NextResponse.json({ groups: data.groups });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createGroupSchema.parse(body);

    const inviteCode = generateInviteCode(data.type === "TRAVEL" ? "TRP" : "HSA");

    const group = await prisma.$transaction(async (tx) => {
      const created = await tx.group.create({
        data: {
          name: data.name,
          description: data.description ?? null,
          type: data.type,
          currency: data.currency,
          inviteCode,
          tripDestination: data.tripDestination ?? null,
          tripStartDate: data.tripStartDate ? new Date(data.tripStartDate) : null,
          tripEndDate: data.tripEndDate ? new Date(data.tripEndDate) : null,
          tripBudgetPaise: data.tripBudgetPaise ?? null,
          createdById: user.id,
          members: {
            create: {
              userId: user.id,
              role: "ADMIN",
            },
          },
        },
      });

      if (data.memberEmails && data.memberEmails.length > 0) {
        const invitedUsers = await tx.user.findMany({
          where: {
            email: { in: data.memberEmails.map((e) => e.toLowerCase()) },
            deletedAt: null,
          },
        });

        for (const iu of invitedUsers) {
          if (iu.id === user.id) continue;
          await tx.groupMember.upsert({
            where: { groupId_userId: { groupId: created.id, userId: iu.id } },
            create: { groupId: created.id, userId: iu.id, role: "MEMBER" },
            update: { isActive: true, leftAt: null },
          });
        }
      }

      return created;
    });

    await logActivity({
      groupId: group.id,
      actorId: user.id,
      action: "GROUP_CREATED",
      entityType: "Group",
      entityId: group.id,
      details: { name: group.name, type: group.type },
    });

    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
