import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { createExpenseSchema } from "@/lib/validation";
import { calculateExpenseSplits } from "@/lib/money";
import { findPotentialDuplicates } from "@/lib/smart";
import { createNotificationsForUsers, handleApiError, logActivity } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const groupId = req.nextUrl.searchParams.get("groupId");
    const category = req.nextUrl.searchParams.get("category");
    const search = req.nextUrl.searchParams.get("search")?.trim();
    const memberId = req.nextUrl.searchParams.get("memberId");

    const memberships = await prisma.groupMember.findMany({
      where: { userId: user.id, isActive: true },
      select: { groupId: true },
    });
    const allowedGroupIds = memberships.map((m) => m.groupId);

    if (groupId && !allowedGroupIds.includes(groupId)) {
      return NextResponse.json({ error: "Access denied for this group" }, { status: 403 });
    }

    const expenses = await prisma.expense.findMany({
      where: {
        groupId: groupId ? groupId : { in: allowedGroupIds },
        ...(category && category !== "ALL" ? { category } : {}),
        ...(search
          ? {
              OR: [
                { title: { contains: search } },
                { description: { contains: search } },
              ],
            }
          : {}),
        ...(memberId
          ? {
              OR: [
                { payers: { some: { userId: memberId } } },
                { splits: { some: { userId: memberId } } },
              ],
            }
          : {}),
      },
      include: {
        group: { select: { id: true, name: true, type: true } },
        payers: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        participants: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        splits: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
        receipts: true,
        createdBy: { select: { id: true, name: true } },
      },
      orderBy: { expenseDate: "desc" },
      take: 100,
    });

    return NextResponse.json({ expenses });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const forceDuplicate = Boolean(body?.forceDuplicate);
    const data = createExpenseSchema.parse(body);

    const membership = await requireGroupMembership(data.groupId, user.id, false);
    if (membership.group.status === "CLOSED") {
      return NextResponse.json({ error: "This group is closed; new expenses cannot be added." }, { status: 400 });
    }

    // Validate payer sum matches total amount
    const totalPaid = data.payers.reduce((s, p) => s + p.paidPaise, 0);
    if (totalPaid !== data.amountPaise) {
      return NextResponse.json(
        { error: "Total paid by payers must equal the total expense amount" },
        { status: 400 }
      );
    }

    // Validate all payers & participants belong to the group
    const activeMembers = await prisma.groupMember.findMany({
      where: { groupId: data.groupId, isActive: true },
      select: { userId: true },
    });
    const memberSet = new Set(activeMembers.map((m) => m.userId));
    for (const p of data.payers) {
      if (!memberSet.has(p.userId)) {
        return NextResponse.json({ error: "All payers must be active members of the group" }, { status: 400 });
      }
    }
    for (const part of data.participants) {
      if (!part.isGuest && !memberSet.has(part.userId)) {
        return NextResponse.json({ error: "All participants must belong to the group" }, { status: 400 });
      }
    }

    // Compute and validate exact integer splits
    const computedSplits = calculateExpenseSplits(
      data.amountPaise,
      data.splitMethod,
      data.participants
    );

    const expenseDate = data.expenseDate ? new Date(data.expenseDate) : new Date();

    // Smart duplicate detection unless user explicitly overrides
    if (!forceDuplicate) {
      const recent = await prisma.expense.findMany({
        where: { groupId: data.groupId, status: "ACTIVE" },
        select: { id: true, title: true, amountPaise: true, expenseDate: true },
        orderBy: { expenseDate: "desc" },
        take: 30,
      });
      const dupes = findPotentialDuplicates(data.amountPaise, data.title, expenseDate, recent);
      if (dupes.length > 0) {
        return NextResponse.json(
          {
            error: `Potential duplicate detected: "${dupes[0].title}" for the same amount was logged recently. Click "Save Anyway" to confirm.`,
            duplicateWarning: dupes[0],
          },
          { status: 409 }
        );
      }
    }

    const created = await prisma.$transaction(async (tx) => {
      const expense = await tx.expense.create({
        data: {
          groupId: data.groupId,
          title: data.title,
          description: data.description ?? null,
          amountPaise: data.amountPaise,
          originalAmountMinor: data.originalAmountMinor ?? data.amountPaise,
          originalCurrency: data.originalCurrency,
          exchangeRateMicro: data.exchangeRateMicro,
          category: data.category,
          paymentMethod: data.paymentMethod,
          splitMethod: data.splitMethod,
          expenseDate,
          notes: data.notes ?? null,
          isOfflineSynced: Boolean(data.isOfflineSynced),
          createdById: user.id,
          payers: {
            create: data.payers.map((p) => ({
              userId: p.userId,
              paidPaise: p.paidPaise,
            })),
          },
          participants: {
            create: data.participants.map((part) => ({
              userId: part.isGuest ? null : part.userId,
              guestName: part.guestName ?? null,
              isGuest: Boolean(part.isGuest),
              isAbsent: Boolean(part.isAbsent),
              shareWeight: part.shareWeight ?? 1,
              percentageBps: part.percentageBps ?? null,
            })),
          },
          splits: {
            create: computedSplits
              .filter((s) => s.owedPaise > 0)
              .map((s) => ({
                userId: s.userId,
                owedPaise: s.owedPaise,
              })),
          },
          ...(data.receipt
            ? {
                receipts: {
                  create: {
                    fileName: data.receipt.fileName,
                    mimeType: data.receipt.mimeType,
                    fileSize: data.receipt.fileSize,
                    dataUrl: data.receipt.dataUrl,
                    ocrText: data.receipt.ocrText ?? null,
                    extractedAmountPaise: data.receipt.extractedAmountPaise ?? null,
                    extractedMerchant: data.receipt.extractedMerchant ?? null,
                    uploadedById: user.id,
                  },
                },
              }
            : {}),
        },
        include: {
          payers: { include: { user: { select: { id: true, name: true } } } },
          splits: { include: { user: { select: { id: true, name: true } } } },
          receipts: true,
        },
      });

      return expense;
    });

    const notifyIds = computedSplits
      .filter((s) => s.owedPaise > 0 && s.userId !== user.id)
      .map((s) => s.userId);

    await createNotificationsForUsers(notifyIds, {
      type: "EXPENSE",
      title: `New expense in ${membership.group.name}`,
      message: `${user.name} added "${data.title}" (₹${(data.amountPaise / 100).toFixed(0)}).`,
      linkUrl: `/groups/${data.groupId}`,
    });

    await logActivity({
      groupId: data.groupId,
      expenseId: created.id,
      actorId: user.id,
      action: "EXPENSE_CREATED",
      entityType: "Expense",
      entityId: created.id,
      details: {
        title: data.title,
        amountPaise: data.amountPaise,
        splitMethod: data.splitMethod,
      },
    });

    return NextResponse.json({ expense: created }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
