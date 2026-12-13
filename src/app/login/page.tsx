"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { HissaLogo } from "@/components/HissaLogo";
import { Button } from "@/components/ui/Primitives";
import { useToast } from "@/components/ToastProvider";

const DEMO_ACCOUNTS = [
  { email: "neev@hissa.app", name: "Neev Patel", role: "Flat 304 Admin & Goa Traveler" },
  { email: "rahul@hissa.app", name: "Rahul Sharma", role: "Roommate & Scooter Payer" },
  { email: "ananya@hissa.app", name: "Ananya Iyer", role: "Goa Trip Admin" },
  { email: "jay@hissa.app", name: "Jay Verma", role: "Wi-Fi Payer & Roommate" },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleDemoLogin = async (demoEmail = "neev@hissa.app") => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: demoEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Demo login failed");
        setLoading(false);
        return;
      }
      toast(`Welcome to HISSA Demo (${json.user.name})!`, "success");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error during demo login");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (searchParams.get("demo") === "1") {
      void handleDemoLogin("neev@hissa.app");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid credentials");
        setLoading(false);
        return;
      }
      toast(`Welcome back, ${json.user.name}!`, "success");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while logging in");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-[var(--bg)]">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link href="/">
            <HissaLogo />
          </Link>
        </div>

        <div className="surface-card p-6 sm:p-8 space-y-5">
          <div>
            <h1 className="font-display text-2xl font-bold">Welcome back</h1>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Log in to check group balances, split bills, or settle up.
            </p>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Email</label>
              <input
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-[var(--text-muted)]">Password</label>
                <Link href="/forgot-password" className="text-xs text-[var(--primary)] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field"
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Signing in..." : "Log in"}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="pt-4 border-t border-[var(--border)] space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
              <Sparkles className="w-3.5 h-3.5" />
              One-Click Demo Accounts (Password: Demo@1234)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="text-left p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--mint)] transition-colors"
                >
                  <p className="text-xs font-semibold text-[var(--text)]">{acc.name}</p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">{acc.role}</p>
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-[var(--text-muted)]">
            New to HISSA?{" "}
            <Link href="/signup" className="font-semibold text-[var(--primary)] hover:underline">
              Create a free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm">Loading...</div>}>
      <LoginContent />
    </Suspense>
  );
}
