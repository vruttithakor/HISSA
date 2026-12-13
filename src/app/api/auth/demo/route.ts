import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";

export async function POST(req: NextRequest) {
  try {
    let email = "neev@hissa.app";
    try {
      const body = await req.json();
      if (body?.email && typeof body.email === "string") {
        email = body.email.toLowerCase().trim();
      }
    } catch {
      // Allow empty POST body for one-click default demo login
    }

    const user = await prisma.user.findFirst({
      where: { email, isDemo: true, deletedAt: null },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Demo account not found. Please run database seed (npm run db:seed)." },
        { status: 404 }
      );
    }

    await setSessionCookie({ userId: user.id, email: user.email, name: user.name });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarColor: user.avatarColor,
        plan: user.plan,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
