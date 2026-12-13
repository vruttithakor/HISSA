import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { parseNaturalExpenseAI } from "@/lib/ai";
import { checkRateLimit, handleApiError } from "@/lib/api-utils";

const parseSchema = z.object({
  text: z.string().trim().min(3, "Enter an expense sentence to parse").max(500),
  groupId: z.string().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`ai-parse:${user.id}`, 30, 60_000)) {
      return NextResponse.json({ error: "Rate limit reached. Try again in a moment." }, { status: 429 });
    }

    const body = await req.json();
    const { text, groupId } = parseSchema.parse(body);

    let groupMembers: { id: string; name: string }[] = [];
    if (groupId) {
      await requireGroupMembership(groupId, user.id, false);
      const members = await prisma.groupMember.findMany({
        where: { groupId, isActive: true },
        include: { user: { select: { id: true, name: true } } },
      });
      groupMembers = members.map((m) => m.user);
    }

    const draft = await parseNaturalExpenseAI({
      text,
      groupMemberNames: groupMembers.map((m) => m.name),
    });

    const matchedMemberIds = groupMembers
      .filter((m) => draft.mentionedNames.includes(m.name))
      .map((m) => m.id);

    return NextResponse.json({
      draft: {
        ...draft,
        matchedMemberIds,
      },
      requiresConfirmation: true,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
