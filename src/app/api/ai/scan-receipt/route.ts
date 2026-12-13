import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { scanReceiptAI } from "@/lib/ai";
import { checkRateLimit, handleApiError } from "@/lib/api-utils";

const scanSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(1).max(80),
  dataUrl: z.string().min(1).max(5_500_000, "Receipt file is too large (max ~4 MB)"),
  textContent: z.string().max(15_000).optional(),
});

const ALLOWED_MIME_PREFIXES = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/gif", "application/pdf", "text/plain"];

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`ai-scan:${user.id}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many receipt scan requests. Please wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const data = scanSchema.parse(body);

    const normalizedMime = data.mimeType.toLowerCase();
    if (!ALLOWED_MIME_PREFIXES.some((m) => normalizedMime.startsWith(m))) {
      return NextResponse.json(
        { error: "Unsupported receipt format. Please upload PNG, JPG, WEBP, PDF, or TXT." },
        { status: 400 }
      );
    }

    const scanned = await scanReceiptAI({
      base64Data: data.dataUrl,
      mimeType: normalizedMime,
      fileName: data.fileName,
      textContent: data.textContent,
    });

    return NextResponse.json({
      scanned,
      requiresConfirmation: true,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
