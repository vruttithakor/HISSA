import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { calculateExpenseSplits } from "@/lib/money";
import { handleApiError, logActivity } from "@/lib/api-utils";

function advanceDate(date: Date, frequency: string): Date {
  const next = new Date(date);
  if (frequency === "WEEKLY") next.setDate(next.getDate() + 7);
  else if (frequency === "QUARTERLY") next.setMonth(next.getMonth() + 3);
  else if (frequency === "YEARLY") next.setFullYear(next.getFullYear() + 1);
  else next.setMonth(next.getMonth() + 1);
  return next;
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const rec = await prisma.recurringExpense.findUnique({ where: { id } });
    if (!rec) {
      return NextResponse.json({ error: "Recurring template not found" }, { status: 404 });
    }

    await requireGroupMembership(rec.groupId, user.id, false);
    const participantIds: string[] = JSON.parse(rec.participantIdsJson || "[]");
    if (participantIds.length === 0) {
      return NextResponse.json({ error: "No participants configured for this recurring expense" }, { status: 400 });
    }

    const splits = calculateExpenseSplits(
      rec.amountPaise,
      "EQUAL",
      participantIds.map((uid) => ({ userId: uid }))
    );

    const nextDue = advanceDate(rec.nextDueDate, rec.frequency);

    const result = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.create({
        data: {
          groupId: rec.groupId,
          title: rec.title,
          description: `Auto-generated from recurring bill (${rec.frequency})`,
          amountPaise: rec.amountPaise,
          originalAmountMinor: rec.amountPaise,
          originalCurrency: "INR",
          category: rec.category,
          paymentMethod: rec.paymentMethod,
          splitMethod: rec.splitMethod,
          expenseDate: new Date(),
          createdById: user.id,
          payers: { create: [{ userId: rec.paidById, paidPaise: rec.amountPaise }] },
          participants: { create: participantIds.map((uid) => ({ userId: uid })) },
          splits: { create: splits.map((s) => ({ userId: s.userId, owedPaise: s.owedPaise })) },
        },
      });

      const updatedRec = await tx.recurringExpense.update({
        where: { id },
        data: {
          lastGeneratedAt: new Date(),
          nextDueDate: nextDue,
        },
      });

      return { expense, recurring: updatedRec };
    });

    await logActivity({
      groupId: rec.groupId,
      expenseId: result.expense.id,
      actorId: user.id,
      action: "RECURRING_EXPENSE_GENERATED",
      entityType: "Expense",
      entityId: result.expense.id,
      details: { recurringId: id, nextDueDate: nextDue.toISOString() },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const rec = await prisma.recurringExpense.findUnique({ where: { id } });
    if (!rec) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await requireGroupMembership(rec.groupId, user.id, false);

    const body = await req.json();
    const updated = await prisma.recurringExpense.update({
      where: { id },
      data: {
        isActive: typeof body.isActive === "boolean" ? body.isActive : !rec.isActive,
      },
    });
    return NextResponse.json({ recurring: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const rec = await prisma.recurringExpense.findUnique({ where: { id } });
    if (!rec) return NextResponse.json({ error: "Not found" }, { status: 404 });
    await requireGroupMembership(rec.groupId, user.id, false);

    await prisma.recurringExpense.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
