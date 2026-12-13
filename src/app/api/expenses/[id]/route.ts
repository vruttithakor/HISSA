import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { calculateExpenseSplits } from "@/lib/money";
import { handleApiError, logActivity } from "@/lib/api-utils";

const patchExpenseSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(400).nullable().optional(),
  category: z.string().min(1).max(60).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  status: z.enum(["ACTIVE", "CANCELLED", "REFUNDED", "DISPUTED"]).optional(),
  disputeReason: z.string().trim().min(3).max(300).optional(),
  amountPaise: z.number().int().positive().optional(),
  splitMethod: z.enum(["EQUAL", "UNEQUAL", "PERCENTAGE", "EXACT", "SHARES", "SELECTED"]).optional(),
  payers: z.array(z.object({ userId: z.string(), paidPaise: z.number().int().positive() })).optional(),
  participants: z
    .array(
      z.object({
        userId: z.string(),
        isAbsent: z.boolean().optional(),
        exactPaise: z.number().int().nonnegative().optional(),
        percentageBps: z.number().int().nonnegative().optional(),
        shareWeight: z.number().int().nonnegative().optional(),
      })
    )
    .optional(),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const expense = await prisma.expense.findUnique({
      where: { id },
      include: {
        group: { select: { id: true, name: true } },
        payers: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        participants: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        splits: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        receipts: true,
        activityLogs: {
          include: { actor: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        },
        disputes: {
          include: { raisedBy: { select: { id: true, name: true } } },
        },
      },
    });

    if (!expense) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await requireGroupMembership(expense.groupId, user.id, false);
    return NextResponse.json({ expense });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;

    const existing = await prisma.expense.findUnique({
      where: { id },
      include: { payers: true, participants: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    }

    await requireGroupMembership(existing.groupId, user.id, false);
    const body = await req.json();
    const data = patchExpenseSchema.parse(body);

    const nextAmount = data.amountPaise ?? existing.amountPaise;
    const nextSplitMethod = (data.splitMethod ?? existing.splitMethod) as
      | "EQUAL"
      | "UNEQUAL"
      | "PERCENTAGE"
      | "EXACT"
      | "SHARES"
      | "SELECTED";

    if (data.payers) {
      const sumPaid = data.payers.reduce((s, p) => s + p.paidPaise, 0);
      if (sumPaid !== nextAmount) {
        return NextResponse.json({ error: "Payer totals must equal the expense amount" }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (data.payers) {
        await tx.expensePayer.deleteMany({ where: { expenseId: id } });
        await tx.expensePayer.createMany({
          data: data.payers.map((p) => ({ expenseId: id, userId: p.userId, paidPaise: p.paidPaise })),
        });
      }

      if (data.participants) {
        const computedSplits = calculateExpenseSplits(nextAmount, nextSplitMethod, data.participants);
        await tx.expenseParticipant.deleteMany({ where: { expenseId: id } });
        await tx.expenseSplit.deleteMany({ where: { expenseId: id } });
        await tx.expenseParticipant.createMany({
          data: data.participants.map((p) => ({
            expenseId: id,
            userId: p.userId,
            isAbsent: Boolean(p.isAbsent),
            shareWeight: p.shareWeight ?? 1,
            percentageBps: p.percentageBps ?? null,
          })),
        });
        await tx.expenseSplit.createMany({
          data: computedSplits
            .filter((s) => s.owedPaise > 0)
            .map((s) => ({
              expenseId: id,
              userId: s.userId,
              owedPaise: s.owedPaise,
            })),
        });
      }

      if (data.status === "DISPUTED" && data.disputeReason) {
        await tx.dispute.create({
          data: {
            groupId: existing.groupId,
            expenseId: id,
            raisedById: user.id,
            reason: data.disputeReason,
          },
        });
      }

      return tx.expense.update({
        where: { id },
        data: {
          ...(data.title !== undefined ? { title: data.title } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.category !== undefined ? { category: data.category } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.amountPaise !== undefined ? { amountPaise: data.amountPaise } : {}),
          ...(data.splitMethod !== undefined ? { splitMethod: data.splitMethod } : {}),
        },
        include: {
          payers: { include: { user: { select: { id: true, name: true } } } },
          splits: { include: { user: { select: { id: true, name: true } } } },
        },
      });
    });

    await logActivity({
      groupId: existing.groupId,
      expenseId: id,
      actorId: user.id,
      action: data.status === "DISPUTED" ? "EXPENSE_DISPUTED" : data.status === "CANCELLED" ? "EXPENSE_CANCELLED" : "EXPENSE_UPDATED",
      entityType: "Expense",
      entityId: id,
      details: { previousTitle: existing.title, previousAmountPaise: existing.amountPaise, changes: data },
    });

    return NextResponse.json({ expense: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
