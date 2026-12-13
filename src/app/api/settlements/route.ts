import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { createSettlementSchema } from "@/lib/validation";
import { createNotificationsForUsers, handleApiError, logActivity } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const groupId = req.nextUrl.searchParams.get("groupId");

    if (groupId) {
      await requireGroupMembership(groupId, user.id, false);
    }

    const settlements = await prisma.settlement.findMany({
      where: groupId
        ? { groupId }
        : {
            OR: [{ fromUserId: user.id }, { toUserId: user.id }],
          },
      include: {
        group: { select: { id: true, name: true } },
        fromUser: { select: { id: true, name: true, avatarColor: true } },
        toUser: { select: { id: true, name: true, avatarColor: true } },
      },
      orderBy: { settledAt: "desc" },
    });

    return NextResponse.json({ settlements });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createSettlementSchema.parse(body);

    if (data.fromUserId === data.toUserId) {
      return NextResponse.json({ error: "Payer and receiver cannot be the same member" }, { status: 400 });
    }

    const membership = await requireGroupMembership(data.groupId, user.id, false);

    const settlement = await prisma.settlement.create({
      data: {
        groupId: data.groupId,
        fromUserId: data.fromUserId,
        toUserId: data.toUserId,
        amountPaise: data.amountPaise,
        paymentMethod: data.paymentMethod,
        referenceNote: data.referenceNote ?? null,
        status: "CONFIRMED",
        createdById: user.id,
      },
      include: {
        fromUser: { select: { id: true, name: true } },
        toUser: { select: { id: true, name: true } },
      },
    });

    const otherUserId = data.fromUserId === user.id ? data.toUserId : data.fromUserId;
    await createNotificationsForUsers([otherUserId], {
      type: "SETTLEMENT",
      title: `Settlement recorded in ${membership.group.name}`,
      message: `${settlement.fromUser.name} → ${settlement.toUser.name}: ₹${(data.amountPaise / 100).toFixed(0)} (${data.paymentMethod}).`,
      linkUrl: `/groups/${data.groupId}`,
    });

    await logActivity({
      groupId: data.groupId,
      actorId: user.id,
      action: "SETTLEMENT_RECORDED",
      entityType: "Settlement",
      entityId: settlement.id,
      details: {
        fromUserId: data.fromUserId,
        toUserId: data.toUserId,
        amountPaise: data.amountPaise,
        paymentMethod: data.paymentMethod,
      },
    });

    return NextResponse.json({ settlement }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
