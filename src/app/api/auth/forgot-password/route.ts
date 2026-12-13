import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { forgotPasswordSchema } from "@/lib/validation";
import { checkRateLimit, handleApiError } from "@/lib/api-utils";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    if (!checkRateLimit(`forgot:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: "Too many reset requests" }, { status: 429 });
    }

    const body = await req.json();
    const { email } = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (!user) {
      return NextResponse.json({
        message: "If an account exists for that email, a password reset link has been generated.",
      });
    }

    const token = crypto.randomBytes(20).toString("hex");
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    return NextResponse.json({
      message: "Password reset link generated (prototype mode — no external email server configured).",
      demoResetToken: token,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
