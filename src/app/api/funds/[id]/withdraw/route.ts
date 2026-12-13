import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { handleApiError, logActivity } from "@/lib/api-utils";

const withdrawSchema = z.object({
  action: z.enum(["REQUEST", "APPROVE", "REJECT"]).default("REQUEST"),
  transactionId: z.string().optional(),
  amountPaise: z.number().int().positive().optional(),
  description: z.string().trim().min(2).max(200).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: fundId } = await context.params;
    const body = await req.json();
    const data = withdrawSchema.parse(body);

    const fund = await prisma.groupFund.findUnique({
      where: { id: fundId },
      include: { contributions: true, transactions: true },
    });
    if (!fund) {
      return NextResponse.json({ error: "Fund not found" }, { status: 404 });
    }

    await requireGroupMembership(fund.groupId, user.id, false);

    if (data.action === "REQUEST") {
      if (!data.amountPaise || !data.description) {
        return NextResponse.json({ error: "Amount and description are required" }, { status: 400 });
      }
      const contributed = fund.contributions.reduce((s, c) => s + c.amountPaise, 0);
      const withdrawn = fund.transactions
        .filter((t) => t.type === "WITHDRAWAL_APPROVED" && t.status === "APPROVED")
        .reduce((s, t) => s + t.amountPaise, 0);
      const available = contributed - withdrawn;

      if (data.amountPaise > available) {
        return NextResponse.json(
          { error: `Requested withdrawal exceeds virtual fund balance (₹${(available / 100).toFixed(2)})` },
          { status: 400 }
        );
      }

      const txRecord = await prisma.fundTransaction.create({
        data: {
          fundId,
          type: "WITHDRAWAL_REQUEST",
          amountPaise: data.amountPaise,
          description: data.description,
          requestedById: user.id,
          status: "PENDING",
          approvalsJson: JSON.stringify([user.id]),
        },
      });

      return NextResponse.json({ transaction: txRecord }, { status: 201 });
    }

    if (!data.transactionId) {
      return NextResponse.json({ error: "Transaction ID required" }, { status: 400 });
    }

    const existingTx = await prisma.fundTransaction.findUnique({ where: { id: data.transactionId } });
    if (!existingTx || existingTx.fundId !== fundId) {
      return NextResponse.json({ error: "Withdrawal request not found" }, { status: 404 });
    }

    const approvals: string[] = JSON.parse(existingTx.approvalsJson || "[]");
    if (data.action === "APPROVE") {
      if (!approvals.includes(user.id)) approvals.push(user.id);
      const isApproved = approvals.length >= 2 || existingTx.requestedById !== user.id;
      const updated = await prisma.fundTransaction.update({
        where: { id: existingTx.id },
        data: {
          approvalsJson: JSON.stringify(approvals),
          type: isApproved ? "WITHDRAWAL_APPROVED" : "WITHDRAWAL_REQUEST",
          status: isApproved ? "APPROVED" : "PENDING",
        },
      });
      await logActivity({
        groupId: fund.groupId,
        actorId: user.id,
        action: "FUND_WITHDRAWAL_APPROVED",
        entityType: "FundTransaction",
        entityId: updated.id,
      });
      return NextResponse.json({ transaction: updated });
    }

    const rejected = await prisma.fundTransaction.update({
      where: { id: existingTx.id },
      data: {
        type: "WITHDRAWAL_REJECTED",
        status: "REJECTED",
      },
    });
    return NextResponse.json({ transaction: rejected });
  } catch (error) {
    return handleApiError(error);
  }
}
