import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "./auth";
import { prisma } from "./prisma";

// Simple in-memory rate limiter for auth and sensitive endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateBucket.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export function handleApiError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Validation error", issues: error.issues },
      { status: 400 }
    );
  }
  if (error instanceof Error) {
    const status = error.message.toLowerCase().includes("not found") ? 404 : 400;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function logActivity(params: {
  groupId?: string | null;
  expenseId?: string | null;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.activityLog.create({
      data: {
        groupId: params.groupId ?? null,
        expenseId: params.expenseId ?? null,
        actorId: params.actorId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        detailsJson: JSON.stringify(params.details ?? {}),
      },
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}

export async function createNotificationsForUsers(
  userIds: string[],
  data: {
    type: string;
    title: string;
    message: string;
    linkUrl?: string;
  }
) {
  const uniqueIds = Array.from(new Set(userIds));
  if (uniqueIds.length === 0) return;
  try {
    await prisma.notification.createMany({
      data: uniqueIds.map((userId) => ({
        userId,
        type: data.type,
        title: data.title,
        message: data.message,
        linkUrl: data.linkUrl ?? null,
      })),
    });
  } catch (err) {
    console.error("Failed to create notifications:", err);
  }
}

export function generateInviteCode(prefix = "HSA"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${code}`;
}
