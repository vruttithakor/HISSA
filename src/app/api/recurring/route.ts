import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { createRecurringSchema } from "@/lib/validation";
import { handleApiError, logActivity } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const memberships = await prisma.groupMember.findMany({
      where: { userId: user.id, isActive: true },
      select: { groupId: true },
    });
    const groupIds = memberships.map((m) => m.groupId);

    const recurring = await prisma.recurringExpense.findMany({
      where: { groupId: { in: groupIds } },
      include: {
        group: { select: { id: true, name: true } },
        paidBy: { select: { id: true, name: true, avatarColor: true } },
      },
      orderBy: { nextDueDate: "asc" },
    });

    return NextResponse.json({ recurring });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createRecurringSchema.parse(body);

    await requireGroupMembership(data.groupId, user.id, false);

    const created = await prisma.recurringExpense.create({
      data: {
        groupId: data.groupId,
        title: data.title,
        amountPaise: data.amountPaise,
        category: data.category,
        paymentMethod: data.paymentMethod,
        splitMethod: data.splitMethod,
        frequency: data.frequency,
        nextDueDate: new Date(data.nextDueDate),
        paidById: data.paidById,
        participantIdsJson: JSON.stringify(data.participantIds),
        createdById: user.id,
      },
      include: {
        group: { select: { id: true, name: true } },
        paidBy: { select: { id: true, name: true } },
      },
    });

    await logActivity({
      groupId: data.groupId,
      actorId: user.id,
      action: "RECURRING_CREATED",
      entityType: "RecurringExpense",
      entityId: created.id,
      details: { title: data.title, frequency: data.frequency },
    });

    return NextResponse.json({ recurring: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
