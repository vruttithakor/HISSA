import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, requireUser, setSessionCookie } from "@/lib/auth";
import { profileUpdateSchema } from "@/lib/validation";
import { handleApiError } from "@/lib/api-utils";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        avatarColor: user.avatarColor,
        plan: user.plan,
        isDemo: user.isDemo,
        createdAt: user.createdAt,
        profile: user.profile,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const data = profileUpdateSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        profile: {
          upsert: {
            create: {
              bio: data.bio ?? null,
              upiId: data.upiId ?? null,
              defaultCurrency: data.defaultCurrency ?? "INR",
              notifyExpenses: data.notifyExpenses ?? true,
              notifyRequests: data.notifyRequests ?? true,
              notifyRecurring: data.notifyRecurring ?? true,
              notifyContributions: data.notifyContributions ?? true,
              privacyShowPhone: data.privacyShowPhone ?? true,
              privacyAllowInvites: data.privacyAllowInvites ?? true,
              darkMode: data.darkMode ?? false,
            },
            update: {
              ...(data.bio !== undefined ? { bio: data.bio } : {}),
              ...(data.upiId !== undefined ? { upiId: data.upiId } : {}),
              ...(data.defaultCurrency !== undefined ? { defaultCurrency: data.defaultCurrency } : {}),
              ...(data.notifyExpenses !== undefined ? { notifyExpenses: data.notifyExpenses } : {}),
              ...(data.notifyRequests !== undefined ? { notifyRequests: data.notifyRequests } : {}),
              ...(data.notifyRecurring !== undefined ? { notifyRecurring: data.notifyRecurring } : {}),
              ...(data.notifyContributions !== undefined ? { notifyContributions: data.notifyContributions } : {}),
              ...(data.privacyShowPhone !== undefined ? { privacyShowPhone: data.privacyShowPhone } : {}),
              ...(data.privacyAllowInvites !== undefined ? { privacyAllowInvites: data.privacyAllowInvites } : {}),
              ...(data.darkMode !== undefined ? { darkMode: data.darkMode } : {}),
            },
          },
        },
      },
      include: { profile: true },
    });

    if (data.name && data.name !== user.name) {
      await setSessionCookie({ userId: updated.id, email: updated.email, name: updated.name });
    }

    return NextResponse.json({
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        avatarColor: updated.avatarColor,
        plan: updated.plan,
        profile: updated.profile,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    if (user.isDemo) {
      return NextResponse.json(
        { error: "Demo accounts cannot be permanently deleted. Create a personal account to test account deletion." },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        deletedAt: new Date(),
        email: `deleted_${user.id}@deleted.hissa.local`,
        name: "Deleted User",
        phone: null,
      },
    });

    await clearSessionCookie();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
