import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { createNotificationsForUsers, handleApiError, logActivity } from "@/lib/api-utils";

const actionSchema = z.object({
  action: z.enum(["ACCEPT", "REJECT", "CANCEL", "REPORT_PAYMENT", "CONFIRM", "DISPUTE"]),
  reportedMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).optional(),
  reportedReference: z.string().trim().max(150).optional(),
  attachmentName: z.string().trim().max(150).optional(),
  note: z.string().trim().max(300).optional(),
});

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    const body = await req.json();
    const data = actionSchema.parse(body);

    const pr = await prisma.paymentRequest.findUnique({ where: { id } });
    if (!pr) {
      return NextResponse.json({ error: "Payment request not found" }, { status: 404 });
    }
    if (pr.fromUserId !== user.id && pr.toUserId !== user.id) {
      return NextResponse.json({ error: "Access denied for this payment request" }, { status: 403 });
    }

    if (data.action === "ACCEPT" || data.action === "REJECT") {
      if (pr.fromUserId !== user.id) {
        return NextResponse.json({ error: "Only the requested payer can accept or reject" }, { status: 403 });
      }
      if (pr.status !== "PENDING") {
        return NextResponse.json({ error: "Request is no longer pending" }, { status: 400 });
      }
    }

    if (data.action === "CANCEL") {
      if (pr.toUserId !== user.id) {
        return NextResponse.json({ error: "Only the requester can cancel this request" }, { status: 403 });
      }
      if (pr.status === "CONFIRMED") {
        return NextResponse.json({ error: "Confirmed requests cannot be cancelled" }, { status: 400 });
      }
    }

    if (data.action === "REPORT_PAYMENT") {
      if (pr.fromUserId !== user.id) {
        return NextResponse.json({ error: "Only the payer can report payment" }, { status: 403 });
      }
      if (!["PENDING", "ACCEPTED", "DISPUTED"].includes(pr.status)) {
        return NextResponse.json({ error: "Cannot report payment in current status" }, { status: 400 });
      }
    }

    if (data.action === "CONFIRM") {
      if (pr.toUserId !== user.id) {
        return NextResponse.json({ error: "Only the receiver can confirm receipt of payment" }, { status: 403 });
      }
      if (pr.status === "CONFIRMED" || pr.status === "CANCELLED" || pr.status === "REJECTED") {
        return NextResponse.json({ error: "Cannot confirm request in current status" }, { status: 400 });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      let nextStatus = pr.status;
      if (data.action === "ACCEPT") nextStatus = "ACCEPTED";
      else if (data.action === "REJECT") nextStatus = "REJECTED";
      else if (data.action === "CANCEL") nextStatus = "CANCELLED";
      else if (data.action === "REPORT_PAYMENT") nextStatus = "PAYMENT_REPORTED";
      else if (data.action === "CONFIRM") nextStatus = "CONFIRMED";
      else if (data.action === "DISPUTE") nextStatus = "DISPUTED";

      const reqUpdate = await tx.paymentRequest.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(data.action === "REPORT_PAYMENT"
            ? {
                reportedMethod: data.reportedMethod ?? "UPI",
                reportedReference: data.reportedReference ?? null,
                attachmentName: data.attachmentName ?? pr.attachmentName,
                attachmentNote: data.attachmentName
                  ? "Screenshot attached — unverified until receiver confirms"
                  : pr.attachmentNote,
                reportedAt: new Date(),
              }
            : {}),
          ...(data.action === "CONFIRM" ? { confirmedAt: new Date() } : {}),
        },
        include: {
          fromUser: { select: { id: true, name: true, avatarColor: true } },
          toUser: { select: { id: true, name: true, avatarColor: true } },
          group: { select: { id: true, name: true } },
        },
      });

      if (["REPORT_PAYMENT", "CONFIRM", "DISPUTE"].includes(data.action)) {
        await tx.paymentConfirmation.create({
          data: {
            paymentRequestId: id,
            confirmedById: user.id,
            status:
              data.action === "REPORT_PAYMENT"
                ? "REPORTED"
                : data.action === "CONFIRM"
                ? "CONFIRMED"
                : "DISPUTED",
            note: data.note ?? data.reportedReference ?? null,
          },
        });
      }

      if (data.action === "DISPUTE") {
        await tx.dispute.create({
          data: {
            groupId: pr.groupId,
            paymentRequestId: id,
            raisedById: user.id,
            reason: data.note || "Payment discrepancy reported",
          },
        });
      }

      // When confirmed in a group context, automatically record a verified group Settlement
      if (data.action === "CONFIRM" && pr.groupId) {
        await tx.settlement.create({
          data: {
            groupId: pr.groupId,
            fromUserId: pr.fromUserId,
            toUserId: pr.toUserId,
            amountPaise: pr.amountPaise,
            paymentMethod: pr.reportedMethod ?? "UPI",
            referenceNote: `Confirmed Payment Request: ${pr.reason}`,
            status: "CONFIRMED",
            createdById: user.id,
          },
        });
      }

      return reqUpdate;
    });

    const otherId = user.id === pr.fromUserId ? pr.toUserId : pr.fromUserId;
    await createNotificationsForUsers([otherId], {
      type: "REQUEST",
      title: `Payment request ${updated.status.toLowerCase().replace("_", " ")}`,
      message: `${user.name} updated "${pr.reason}" (₹${(pr.amountPaise / 100).toFixed(0)}).`,
      linkUrl: "/requests",
    });

    await logActivity({
      groupId: pr.groupId,
      actorId: user.id,
      action: `PAYMENT_REQUEST_${data.action}`,
      entityType: "PaymentRequest",
      entityId: id,
    });

    return NextResponse.json({ request: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
