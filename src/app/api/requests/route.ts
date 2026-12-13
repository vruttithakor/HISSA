import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { createPaymentRequestSchema } from "@/lib/validation";
import { createNotificationsForUsers, handleApiError, logActivity } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const requests = await prisma.paymentRequest.findMany({
      where: {
        OR: [{ fromUserId: user.id }, { toUserId: user.id }],
      },
      include: {
        fromUser: { select: { id: true, name: true, avatarColor: true, email: true } },
        toUser: { select: { id: true, name: true, avatarColor: true, email: true } },
        group: { select: { id: true, name: true } },
        expense: { select: { id: true, title: true } },
        confirmations: {
          include: { confirmedBy: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ requests });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createPaymentRequestSchema.parse(body);

    if (data.fromUserId === user.id) {
      return NextResponse.json({ error: "You cannot request money from yourself" }, { status: 400 });
    }
    if (data.groupId) {
      await requireGroupMembership(data.groupId, user.id, false);
    }

    const request = await prisma.paymentRequest.create({
      data: {
        groupId: data.groupId ?? null,
        fromUserId: data.fromUserId,
        toUserId: user.id,
        expenseId: data.expenseId ?? null,
        amountPaise: data.amountPaise,
        reason: data.reason,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        attachmentName: data.attachmentName ?? null,
        attachmentNote: data.attachmentNote ?? null,
        status: "PENDING",
      },
      include: {
        fromUser: { select: { id: true, name: true, avatarColor: true } },
        toUser: { select: { id: true, name: true, avatarColor: true } },
        group: { select: { id: true, name: true } },
      },
    });

    await createNotificationsForUsers([data.fromUserId], {
      type: "REQUEST",
      title: `Payment request from ${user.name}`,
      message: `${user.name} requested ₹${(data.amountPaise / 100).toFixed(0)} for "${data.reason}".`,
      linkUrl: "/requests",
    });

    await logActivity({
      groupId: data.groupId ?? null,
      actorId: user.id,
      action: "PAYMENT_REQUEST_SENT",
      entityType: "PaymentRequest",
      entityId: request.id,
      details: { amountPaise: data.amountPaise, fromUserId: data.fromUserId },
    });

    return NextResponse.json({ request }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
