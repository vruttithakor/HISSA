"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { HissaLogo } from "@/components/HissaLogo";
import { Button } from "@/components/ui/Primitives";

export default function JoinByCodePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "need_auth">("idle");
  const [message, setMessage] = useState("");

  const joinGroup = async () => {
    setStatus("loading");
    const res = await fetch("/api/groups/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode: params.code }),
    });
    const json = await res.json();
    if (res.status === 401) {
      setStatus("need_auth");
      return;
    }
    if (!res.ok) {
      setStatus("error");
      setMessage(json.error || "Invalid invite code");
      return;
    }
    router.push(`/groups/${json.group.id}`);
  };

  useEffect(() => {
    void joinGroup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.code]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg)]">
      <div className="surface-card p-6 max-w-md w-full text-center space-y-4">
        <div className="flex justify-center">
          <HissaLogo />
        </div>
        <h1 className="font-display text-xl font-bold">Joining Group ({params.code})</h1>
        {status === "loading" && <p className="text-sm text-[var(--text-muted)]">Verifying invite link...</p>}
        {status === "need_auth" && (
          <div className="space-y-3">
            <p className="text-sm text-[var(--text-muted)]">
              Please log in or create an account first to join this group.
            </p>
            <div className="flex gap-2 justify-center">
              <Link href="/login" className="px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-sm font-semibold">
                Log in
              </Link>
              <Link href="/signup" className="px-4 py-2 rounded-xl border border-[var(--border)] text-sm font-semibold">
                Sign up
              </Link>
            </div>
          </div>
        )}
        {status === "error" && (
          <div className="space-y-3">
            <p className="text-sm text-red-600">{message}</p>
            <Button onClick={() => router.push("/groups")}>Go to Groups</Button>
          </div>
        )}
      </div>
    </div>
  );
}
