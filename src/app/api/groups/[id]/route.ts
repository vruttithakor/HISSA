import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { getGroupLedger } from "@/lib/ledger";
import { updateGroupSchema } from "@/lib/validation";
import { handleApiError, logActivity } from "@/lib/api-utils";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireGroupMembership(id, user.id, false);

    const ledger = await getGroupLedger(id);
    if (!ledger) {
      return NextResponse.json({ error: "Group not found" }, { status: 404 });
    }
    return NextResponse.json(ledger);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await context.params;
    await requireGroupMembership(id, user.id, true);

    const body = await req.json();
    const data = updateGroupSchema.parse(body);

    const updated = await prisma.group.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.type !== undefined ? { type: data.type } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.tripDestination !== undefined ? { tripDestination: data.tripDestination } : {}),
        ...(data.tripStartDate !== undefined
          ? { tripStartDate: data.tripStartDate ? new Date(data.tripStartDate) : null }
          : {}),
        ...(data.tripEndDate !== undefined
          ? { tripEndDate: data.tripEndDate ? new Date(data.tripEndDate) : null }
          : {}),
        ...(data.tripBudgetPaise !== undefined ? { tripBudgetPaise: data.tripBudgetPaise } : {}),
      },
    });

    await logActivity({
      groupId: id,
      actorId: user.id,
      action: "GROUP_UPDATED",
      entityType: "Group",
      entityId: id,
      details: data,
    });

    return NextResponse.json({ group: updated });
  } catch (error) {
    return handleApiError(error);
  }
}
