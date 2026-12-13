import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getUserDashboardData } from "@/lib/ledger";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    const data = await getUserDashboardData(user.id);
    return NextResponse.json(data);
  } catch (error) {
    return handleApiError(error);
  }
}
