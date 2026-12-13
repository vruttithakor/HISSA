import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { getGroupLedger } from "@/lib/ledger";
import { createNotificationsForUsers, handleApiError, logActivity } from "@/lib/api-utils";

const addMemberSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
  weightDays: z.number().int().min(1).max(365).default(30),
});

const updateMemberSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
  weightDays: z.number().int().min(1).max(365).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: groupId } = await context.params;
    const membership = await requireGroupMembership(groupId, user.id, true);

    const body = await req.json();
    const data = addMemberSchema.parse(body);

    const targetUser = await prisma.user.findFirst({
      where: { email: data.email, deletedAt: null },
    });

    if (!targetUser) {
      // Record invitation for someone not yet registered
      const inv = await prisma.invitation.create({
        data: {
          groupId,
          email: data.email,
          code: `INV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          invitedById: user.id,
          expiresAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });
      return NextResponse.json(
        {
          invited: true,
          invitation: inv,
          message: `No registered account found for ${data.email}. An invitation record has been created — share group code ${membership.group.inviteCode} with them.`,
        },
        { status: 201 }
      );
    }

    const member = await prisma.groupMember.upsert({
      where: { groupId_userId: { groupId, userId: targetUser.id } },
      create: {
        groupId,
        userId: targetUser.id,
        role: data.role,
        weightDays: data.weightDays,
      },
      update: {
        isActive: true,
        leftAt: null,
        role: data.role,
        weightDays: data.weightDays,
      },
      include: {
        user: { select: { id: true, name: true, email: true, avatarColor: true } },
      },
    });

    await createNotificationsForUsers([targetUser.id], {
      type: "SYSTEM",
      title: `Added to ${membership.group.name}`,
      message: `${user.name} added you to "${membership.group.name}".`,
      linkUrl: `/groups/${groupId}`,
    });

    await logActivity({
      groupId,
      actorId: user.id,
      action: "MEMBER_ADDED",
      entityType: "GroupMember",
      entityId: targetUser.id,
      details: { memberName: targetUser.name, role: data.role },
    });

    return NextResponse.json({ member }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: groupId } = await context.params;
    await requireGroupMembership(groupId, user.id, true);

    const body = await req.json();
    const data = updateMemberSchema.parse(body);

    const updated = await prisma.groupMember.update({
      where: { groupId_userId: { groupId, userId: data.userId } },
      data: {
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.weightDays !== undefined ? { weightDays: data.weightDays } : {}),
      },
    });

    await logActivity({
      groupId,
      actorId: user.id,
      action: "MEMBER_ROLE_UPDATED",
      entityType: "GroupMember",
      entityId: data.userId,
      details: data,
    });

    return NextResponse.json({ member: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id: groupId } = await context.params;
    const targetUserId = req.nextUrl.searchParams.get("userId") || user.id;

    const isSelfLeave = targetUserId === user.id;
    await requireGroupMembership(groupId, user.id, !isSelfLeave);

    const ledger = await getGroupLedger(groupId);
    const bal = ledger?.balances.find((b) => b.userId === targetUserId)?.netBalancePaise ?? 0;

    if (bal !== 0) {
      return NextResponse.json(
        { error: "Cannot remove or leave while this member has an unsettled balance. Settle up first." },
        { status: 400 }
      );
    }

    await prisma.groupMember.update({
      where: { groupId_userId: { groupId, userId: targetUserId } },
      data: {
        isActive: false,
        leftAt: new Date(),
      },
    });

    await logActivity({
      groupId,
      actorId: user.id,
      action: isSelfLeave ? "MEMBER_LEFT" : "MEMBER_REMOVED",
      entityType: "GroupMember",
      entityId: targetUserId,
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
