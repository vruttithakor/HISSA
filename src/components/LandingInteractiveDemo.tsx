"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "./ui/Primitives";
import { formatINR } from "@/lib/money";

export function LandingInteractiveDemo() {
  const router = useRouter();
  const [amount, setAmount] = useState(1200);
  const [people, setPeople] = useState(4);
  const [demoLoading, setDemoLoading] = useState(false);

  const perPersonPaise = Math.round((amount * 100) / Math.max(1, people));

  const launchDemo = async () => {
    setDemoLoading(true);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      if (res.ok) {
        router.push("/dashboard");
        router.refresh();
      }
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="surface-card p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
            Live Split Preview
          </span>
          <h3 className="font-display font-bold text-base mt-0.5">Flat 304 Dinner &amp; Chai</h3>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--mint)] text-[var(--mint-text)] text-xs font-medium">
          <Sparkles className="w-3.5 h-3.5" />
          Exact Paise Math
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-[var(--text-muted)] mb-1">Bill Amount (₹)</label>
          <input
            type="number"
            min={10}
            max={100000}
            value={amount}
            onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 0))}
            className="input-field font-semibold tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs text-[var(--text-muted)] mb-1">Friends Sharing</label>
          <input
            type="number"
            min={2}
            max={12}
            value={people}
            onChange={(e) => setPeople(Math.min(12, Math.max(2, Number(e.target.value) || 2)))}
            className="input-field font-semibold tabular-nums"
          />
        </div>
      </div>

      <div className="surface-subtle rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-[var(--text-muted)]">Each person&apos;s share</span>
          <span className="font-display font-bold text-xl text-[var(--primary)] tabular-nums">
            {formatINR(perPersonPaise)}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
          <CheckCircle2 className="w-4 h-4 text-forest-500 shrink-0" />
          <span>You paid {formatINR(amount * 100)} — {people - 1} friends owe you {formatINR(perPersonPaise)} each.</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <Button onClick={launchDemo} disabled={demoLoading} className="w-full">
          {demoLoading ? "Opening Demo..." : "Explore Live Demo"}
          <ArrowRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
