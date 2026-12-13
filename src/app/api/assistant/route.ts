import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { buildUserAISnapshot } from "@/lib/ai-context";
import { askHissaAssistantAI } from "@/lib/ai";
import { checkRateLimit, handleApiError } from "@/lib/api-utils";

const querySchema = z.object({
  question: z.string().trim().min(2, "Ask a short question").max(500),
  groupId: z.string().optional().nullable(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(1200),
      })
    )
    .max(10)
    .optional(),
});

/**
 * Read-only HISSA AI Expense Assistant.
 * Uses strictly authorized DB ledger snapshots + Gemini AI (with deterministic fallback).
 */
export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`ai-assistant:${user.id}`, 30, 60_000)) {
      return NextResponse.json({ error: "Too many AI assistant requests. Please wait a moment." }, { status: 429 });
    }

    const body = await req.json();
    const { question, groupId, history } = querySchema.parse(body);

    if (groupId) {
      await requireGroupMembership(groupId, user.id, false);
    }

    const snapshot = await buildUserAISnapshot(user.id, groupId || undefined);
    const result = await askHissaAssistantAI({ question, snapshot, history });

    return NextResponse.json({
      answer: result.answer,
      provider: result.provider,
      model: result.model,
      readOnlyNotice: "HISSA AI Assistant is strictly read-only and never alters financial records.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
