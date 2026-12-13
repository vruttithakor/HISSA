import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { checkRateLimit, handleApiError } from "@/lib/api-utils";

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "local";
    if (!checkRateLimit(`login:${ip}`, 25, 60_000)) {
      return NextResponse.json({ error: "Too many login attempts. Please wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const data = loginSchema.parse(body);

    const user = await prisma.user.findFirst({
      where: { email: data.email, deletedAt: null },
    });

    if (!user || !(await verifyPassword(data.password, user.passwordHash))) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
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
