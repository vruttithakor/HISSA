import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser();
    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";

    const users = await prisma.user.findMany({
      where: {
        deletedAt: null,
        id: { not: user.id },
        ...(q
          ? {
              OR: [{ name: { contains: q } }, { email: { contains: q } }],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarColor: true,
      },
      take: 20,
      orderBy: { name: "asc" },
    });

    return NextResponse.json({ users });
  } catch (error) {
    return handleApiError(error);
  }
}
