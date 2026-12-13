import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const format = req.nextUrl.searchParams.get("format") || "csv";
    const groupId = req.nextUrl.searchParams.get("groupId");

    const memberships = await prisma.groupMember.findMany({
      where: { userId: user.id, isActive: true },
      select: { groupId: true },
    });
    const allowedIds = memberships.map((m) => m.groupId);
    if (groupId && !allowedIds.includes(groupId)) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const expenses = await prisma.expense.findMany({
      where: { groupId: groupId ? groupId : { in: allowedIds } },
      include: {
        group: { select: { name: true } },
        payers: { include: { user: { select: { name: true } } } },
        splits: { include: { user: { select: { name: true } } } },
      },
      orderBy: { expenseDate: "desc" },
    });

    if (format === "json") {
      return new NextResponse(JSON.stringify({ exportedAt: new Date().toISOString(), expenses }, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="hissa-export-${Date.now()}.json"`,
        },
      });
    }

    const header = ["Date", "Group", "Title", "Category", "Amount (INR)", "Method", "Split", "Status", "Paid By"];
    const rows = expenses.map((e) => [
      new Date(e.expenseDate).toISOString().slice(0, 10),
      `"${e.group.name.replace(/"/g, '""')}"`,
      `"${e.title.replace(/"/g, '""')}"`,
      `"${e.category}"`,
      (e.amountPaise / 100).toFixed(2),
      e.paymentMethod,
      e.splitMethod,
      e.status,
      `"${e.payers.map((p) => p.user.name).join(", ")}"`,
    ]);

    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="hissa-expenses-${Date.now()}.csv"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
