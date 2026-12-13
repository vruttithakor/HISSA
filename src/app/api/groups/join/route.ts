import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError, logActivity } from "@/lib/api-utils";

const joinSchema = z.object({
  inviteCode: z.string().trim().min(4, "Invite code is required"),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const { inviteCode } = joinSchema.parse(body);

    const group = await prisma.group.findUnique({
      where: { inviteCode: inviteCode.toUpperCase() },
    });

    if (!group) {
      return NextResponse.json({ error: "No group found with that invite code" }, { status: 404 });
    }
    if (group.status === "CLOSED") {
      return NextResponse.json({ error: "This group has been closed and is no longer accepting members" }, { status: 400 });
    }

    const existing = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
    });

    if (existing?.isActive) {
      return NextResponse.json({ group, message: "You are already a member of this group" });
    }

    await prisma.groupMember.upsert({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
      create: {
        groupId: group.id,
        userId: user.id,
        role: "MEMBER",
      },
      update: {
        isActive: true,
        leftAt: null,
        joinedAt: new Date(),
      },
    });

    await logActivity({
      groupId: group.id,
      actorId: user.id,
      action: "MEMBER_JOINED",
      entityType: "GroupMember",
      entityId: user.id,
      details: { via: "inviteCode", name: user.name },
    });

    return NextResponse.json({ group, message: `Joined ${group.name}!` });
  } catch (error) {
    return handleApiError(error);
  }
}
