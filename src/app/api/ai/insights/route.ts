import { NextRequest, NextResponse } from "next/server";
import { requireGroupMembership, requireUser } from "@/lib/auth";
import { buildUserAISnapshot } from "@/lib/ai-context";
import { enhanceFinancialInsightsAI } from "@/lib/ai";
import { handleApiError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const groupId = req.nextUrl.searchParams.get("groupId");
    const skipAi = req.nextUrl.searchParams.get("skipAi") === "1";
    if (groupId) {
      await requireGroupMembership(groupId, user.id, false);
    }

    const snapshot = await buildUserAISnapshot(user.id, groupId || undefined);
    const aiSummary = skipAi
      ? { narrative: "", tips: [], provider: "local-fallback" as const }
      : await enhanceFinancialInsightsAI(snapshot);

    return NextResponse.json({
      snapshot,
      aiSummary,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
