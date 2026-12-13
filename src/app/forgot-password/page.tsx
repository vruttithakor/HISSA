"use client";

import React, { useState } from "react";
import Link from "next/link";
import { HissaLogo } from "@/components/HissaLogo";
import { Button } from "@/components/ui/Primitives";
import { useToast } from "@/components/ToastProvider";

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [error, setError] = useState<string | null>(null);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/auth/forgot-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Could not send reset link");
      return;
    }
    if (json.demoResetToken) {
      setDemoToken(json.demoResetToken);
      setToken(json.demoResetToken);
    }
    setStep("reset");
    toast("Reset token generated!", "info");
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Reset failed");
      return;
    }
    setStep("done");
    toast("Password updated!", "success");
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--bg)]">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <HissaLogo />
          </Link>
        </div>

        <div className="surface-card p-6 sm:p-8 space-y-4">
          <h1 className="font-display text-xl font-bold">Reset your password</h1>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {step === "request" && (
            <form onSubmit={requestReset} className="space-y-4">
              <p className="text-xs text-[var(--text-muted)]">
                Enter your account email to generate a secure password reset token.
              </p>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
              />
              <Button type="submit" className="w-full">
                Generate Reset Token
              </Button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={submitReset} className="space-y-3.5">
              {demoToken && (
                <div className="rounded-xl bg-[var(--mint)] text-[var(--mint-text)] p-3 text-xs">
                  Prototype Reset Token auto-filled: <code className="font-mono font-bold">{demoToken}</code>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Reset Token</label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="input-field font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="At least 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="input-field"
                />
              </div>
              <Button type="submit" className="w-full">
                Update Password
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="space-y-4 text-sm">
              <p className="text-[var(--text-muted)]">Your password has been updated successfully.</p>
              <Link href="/login" className="block text-center py-2.5 rounded-xl bg-[var(--primary)] text-white font-semibold">
                Back to Login
              </Link>
            </div>
          )}

          <p className="text-center text-xs text-[var(--text-muted)]">
            <Link href="/login" className="hover:underline">Back to log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
