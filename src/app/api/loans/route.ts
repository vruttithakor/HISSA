import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { createLoanSchema } from "@/lib/validation";
import { createNotificationsForUsers, handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const loans = await prisma.personalLoan.findMany({
      where: {
        OR: [{ lenderId: user.id }, { borrowerId: user.id }],
      },
      include: {
        lender: { select: { id: true, name: true, avatarColor: true, email: true } },
        borrower: { select: { id: true, name: true, avatarColor: true, email: true } },
        repayments: {
          include: { recordedBy: { select: { id: true, name: true } } },
          orderBy: { paidAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = loans.map((loan) => {
      const repaidPaise = loan.repayments.reduce((s, r) => s + r.amountPaise, 0);
      return {
        ...loan,
        repaidPaise,
        outstandingPaise: Math.max(0, loan.amountPaise - repaidPaise),
      };
    });

    return NextResponse.json({ loans: enriched });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = createLoanSchema.parse(body);

    if (data.counterpartyUserId === user.id) {
      return NextResponse.json({ error: "Counterparty must be another user" }, { status: 400 });
    }

    const counterparty = await prisma.user.findFirst({
      where: { id: data.counterpartyUserId, deletedAt: null },
    });
    if (!counterparty) {
      return NextResponse.json({ error: "Friend user not found" }, { status: 404 });
    }

    const isLender = data.direction === "LENT";
    const loan = await prisma.personalLoan.create({
      data: {
        lenderId: isLender ? user.id : data.counterpartyUserId,
        borrowerId: isLender ? data.counterpartyUserId : user.id,
        amountPaise: data.amountPaise,
        reason: data.reason,
        loanDate: data.loanDate ? new Date(data.loanDate) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        status: "PENDING_CONFIRMATION",
        lenderConfirmed: isLender,
        borrowerConfirmed: !isLender,
      },
      include: {
        lender: { select: { id: true, name: true, avatarColor: true } },
        borrower: { select: { id: true, name: true, avatarColor: true } },
        repayments: true,
      },
    });

    await createNotificationsForUsers([data.counterpartyUserId], {
      type: "REQUEST",
      title: `Personal loan logged by ${user.name}`,
      message: `${user.name} logged ₹${(data.amountPaise / 100).toFixed(0)} (${data.reason}). Please confirm.`,
      linkUrl: "/lending",
    });

    return NextResponse.json(
      { loan: { ...loan, repaidPaise: 0, outstandingPaise: loan.amountPaise } },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
