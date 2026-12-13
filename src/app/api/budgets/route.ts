import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";

const budgetSchema = z.object({
  category: z.string().min(1).max(60),
  monthlyLimitPaise: z.number().int().positive(),
  alertThresholdPct: z.number().int().min(10).max(100).default(80),
});

export async function GET() {
  try {
    const user = await requireUser();
    const budgets = await prisma.budget.findMany({
      where: { userId: user.id },
      orderBy: { category: "asc" },
    });
    return NextResponse.json({ budgets });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = budgetSchema.parse(body);

    const existing = await prisma.budget.findFirst({
      where: { userId: user.id, category: data.category },
    });

    const budget = existing
      ? await prisma.budget.update({
          where: { id: existing.id },
          data: {
            monthlyLimitPaise: data.monthlyLimitPaise,
            alertThresholdPct: data.alertThresholdPct,
          },
        })
      : await prisma.budget.create({
          data: {
            userId: user.id,
            category: data.category,
            monthlyLimitPaise: data.monthlyLimitPaise,
            alertThresholdPct: data.alertThresholdPct,
          },
        });

    return NextResponse.json({ budget }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
