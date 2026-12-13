import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { createNotificationsForUsers, handleApiError } from "@/lib/api-utils";

const loanActionSchema = z.object({
  action: z.enum(["CONFIRM_LOAN", "REPAY", "DISPUTE"]).default("REPAY"),
  amountPaise: z.number().int().positive().optional(),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).default("UPI"),
  note: z.string().trim().max(200).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const data = loanActionSchema.parse(body);

    const loan = await prisma.personalLoan.findUnique({
      where: { id },
      include: { repayments: true },
    });
    if (!loan) {
      return NextResponse.json({ error: "Loan record not found" }, { status: 404 });
    }
    if (loan.lenderId !== user.id && loan.borrowerId !== user.id) {
      return NextResponse.json({ error: "Access denied for this loan" }, { status: 403 });
    }

    const otherPartyId = loan.lenderId === user.id ? loan.borrowerId : loan.lenderId;

    if (data.action === "CONFIRM_LOAN") {
      const lenderConfirmed = loan.lenderId === user.id ? true : loan.lenderConfirmed;
      const borrowerConfirmed = loan.borrowerId === user.id ? true : loan.borrowerConfirmed;
      const updated = await prisma.personalLoan.update({
        where: { id },
        data: {
          lenderConfirmed,
          borrowerConfirmed,
          status: lenderConfirmed && borrowerConfirmed ? "ACTIVE" : loan.status,
        },
      });
      await createNotificationsForUsers([otherPartyId], {
        type: "SYSTEM",
        title: "Personal loan confirmed",
        message: `${user.name} confirmed the loan for "${loan.reason}".`,
        linkUrl: "/lending",
      });
      return NextResponse.json({ loan: updated });
    }

    if (data.action === "DISPUTE") {
      const updated = await prisma.personalLoan.update({
        where: { id },
        data: { status: "DISPUTED" },
      });
      return NextResponse.json({ loan: updated });
    }

    // REPAY
    if (!data.amountPaise) {
      return NextResponse.json({ error: "Repayment amount is required" }, { status: 400 });
    }
    const alreadyRepaid = loan.repayments.reduce((s, r) => s + r.amountPaise, 0);
    const outstanding = loan.amountPaise - alreadyRepaid;
    if (data.amountPaise > outstanding) {
      return NextResponse.json(
        { error: `Repayment exceeds outstanding balance (₹${(outstanding / 100).toFixed(2)})` },
        { status: 400 }
      );
    }

    const newRepaid = alreadyRepaid + data.amountPaise;
    const nextStatus = newRepaid >= loan.amountPaise ? "REPAID" : "PARTIALLY_REPAID";

    const updated = await prisma.$transaction(async (tx) => {
      await tx.loanRepayment.create({
        data: {
          loanId: id,
          amountPaise: data.amountPaise!,
          paymentMethod: data.paymentMethod,
          note: data.note ?? null,
          recordedById: user.id,
          confirmedByOther: loan.lenderId === user.id,
        },
      });

      return tx.personalLoan.update({
        where: { id },
        data: { status: nextStatus },
        include: {
          lender: { select: { id: true, name: true, avatarColor: true } },
          borrower: { select: { id: true, name: true, avatarColor: true } },
          repayments: {
            include: { recordedBy: { select: { id: true, name: true } } },
            orderBy: { paidAt: "desc" },
          },
        },
      });
    });

    await createNotificationsForUsers([otherPartyId], {
      type: "SETTLEMENT",
      title: "Loan repayment recorded",
      message: `${user.name} recorded ₹${(data.amountPaise / 100).toFixed(0)} repayment on "${loan.reason}".`,
      linkUrl: "/lending",
    });

    return NextResponse.json({
      loan: {
        ...updated,
        repaidPaise: newRepaid,
        outstandingPaise: Math.max(0, loan.amountPaise - newRepaid),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
