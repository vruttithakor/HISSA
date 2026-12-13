"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ScanLine,
  Sparkles,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Badge, Button, SkeletonCard } from "@/components/ui/Primitives";
import { CategoryComparisonChart, MonthlyTrendChart } from "@/components/DashboardCharts";
import { QuickAddExpenseModal, SimpleGroupOption } from "@/components/QuickAddExpenseModal";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatINR, toPaise } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";

interface InsightsPayload {
  snapshot: {
    user: { id: string; name: string };
    totals: {
      totalGroupSpendingAllTimePaise: number;
      groupSpendingThisMonthPaise: number;
      groupSpendingLastMonthPaise: number;
      groupSpendMoMDeltaPaise: number;
      groupSpendMoMDeltaPct: number | null;
      pendingSettlementsTotalPaise: number;
    };
    groups: { id: string; name: string; type: string }[];
    monthlyTrend: { label: string; groupRupees: number; myShareRupees: number }[];
    categoryComparison: {
      category: string;
      thisMonthGroupPaise: number;
      lastMonthGroupPaise: number;
      allTimeGroupPaise: number;
      deltaPct: number | null;
    }[];
    highestCategory: { category: string; allTimeGroupPaise: number } | null;
    budgetRecommendations: {
      category: string;
      currentMonthMySharePaise: number;
      avgMonthlyMySharePaise: number;
      configuredLimitPaise: number | null;
      usagePct: number | null;
      suggestedLimitPaise: number;
      status: "OK" | "APPROACHING" | "OVER_BUDGET" | "UNSET";
      tip: string;
    }[];
    settlementPlans: {
      groupId: string;
      groupName: string;
      suggestions: {
        fromUserId: string;
        fromName: string;
        toUserId: string;
        toName: string;
        amountPaise: number;
        fromRemainingAfterPaise: number;
        toRemainingAfterPaise: number;
      }[];
    }[];
    deterministicInsights: {
      id: string;
      severity: "info" | "warning" | "positive";
      title: string;
      description: string;
    }[];
  };
  aiSummary: {
    narrative: string;
    tips: string[];
    provider: "gemini" | "local-fallback";
  };
}

export default function InsightsDashboardPage() {
  const { toast } = useToast();
  const [data, setData] = useState<InsightsPayload | null>(null);
  const [groupId, setGroupId] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [bCat, setBCat] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [bLimit, setBLimit] = useState("5000");

  // Quick Add / Receipt Scanner modal
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [groupOptions, setGroupOptions] = useState<SimpleGroupOption[]>([]);

  const loadData = useCallback(async (selectedGroupId: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const qs = selectedGroupId ? `?groupId=${encodeURIComponent(selectedGroupId)}` : "";
      const res = await fetch(`/api/ai/insights${qs}`);
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setErrorMsg(j.error || "Could not load AI Insights");
        return;
      }
      const payload: InsightsPayload = await res.json();
      setData(payload);

      const detailed = await Promise.all(
        payload.snapshot.groups.map(async (g) => {
          const r = await fetch(`/api/groups/${g.id}`);
          if (!r.ok) return { id: g.id, name: g.name, type: g.type, members: [] };
          const led = await r.json();
          return {
            id: g.id,
            name: g.name,
            type: g.type,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            members: (led.group?.members || []).filter((m: any) => m.isActive).map((m: any) => m.user),
          };
        })
      );
      setGroupOptions(detailed);
    } catch {
      setErrorMsg("Network error loading AI Insights.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(groupId);
  }, [groupId, loadData]);

  const applyBudget = async (category: string, limitPaise: number) => {
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category,
        monthlyLimitPaise: limitPaise,
        alertThresholdPct: 80,
      }),
    });
    if (res.ok) {
      toast(`Applied ${formatINR(limitPaise)} monthly budget for ${category}`, "success");
      void loadData(groupId);
    } else {
      toast("Failed to save budget", "error");
    }
  };

  const saveCustomBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await applyBudget(bCat, toPaise(bLimit));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid budget amount", "error");
    }
  };

  const recordQuickSettlement = async (
    targetGroupId: string,
    fromUserId: string,
    toUserId: string,
    amountPaise: number
  ) => {
    const res = await fetch("/api/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        groupId: targetGroupId,
        fromUserId,
        toUserId,
        amountPaise,
        paymentMethod: "UPI",
        referenceNote: "Recorded via Smart Settlement Assistant",
      }),
    });
    if (res.ok) {
      toast("Settlement recorded! Balances updated.", "success");
      void loadData(groupId);
    } else {
      const j = await res.json().catch(() => ({}));
      toast(j.error || "Could not record settlement", "error");
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="surface-card p-6 text-sm text-red-600">
        {errorMsg || "Unable to load AI Insights."}
      </div>
    );
  }

  const { snapshot, aiSummary } = data;
  const { totals } = snapshot;

  const comparisonChartData = snapshot.categoryComparison.map((c) => ({
    category: c.category,
    thisMonthRupees: Math.round(c.thisMonthGroupPaise / 100),
    lastMonthRupees: Math.round(c.lastMonthGroupPaise / 100),
  }));

  const budgetAlerts = snapshot.budgetRecommendations.filter(
    (b) => b.status === "OVER_BUDGET" || b.status === "APPROACHING"
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl sm:text-3xl font-bold">AI Insights Dashboard</h1>
            <Badge variant="green">
              <Sparkles className="w-3 h-3" />
              {aiSummary.provider === "gemini" ? "Gemini AI" : "Smart Ledger"}
            </Badge>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Database-verified financial analytics, AI spending explanations, budget suggestions, and settlement plans.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter insights by group"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="input-field sm:w-52 text-xs"
          >
            <option value="">All My Groups</option>
            {snapshot.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <Button size="sm" variant="secondary" onClick={() => setQuickAddOpen(true)}>
            <ScanLine className="w-4 h-4" />
            Smart Entry / Scan Receipt
          </Button>
          <Link
            href="/assistant"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-white"
          >
            <Bot className="w-4 h-4" />
            Ask AI Assistant
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Total Group Spending</span>
            <Wallet className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {formatINR(totals.totalGroupSpendingAllTimePaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            This month: {formatINR(totals.groupSpendingThisMonthPaise)}
          </p>
        </div>

        <div className="surface-card p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Month-over-Month Delta</span>
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {totals.groupSpendMoMDeltaPaise >= 0 ? "+" : "-"}
            {formatINR(Math.abs(totals.groupSpendMoMDeltaPaise))}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {totals.groupSpendMoMDeltaPct !== null
              ? `${totals.groupSpendMoMDeltaPct > 0 ? "+" : ""}${totals.groupSpendMoMDeltaPct}% vs last month`
              : "First tracked month"}
          </p>
        </div>

        <div className="surface-card p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Highest Category</span>
            <Sparkles className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <p className="font-display text-xl font-bold truncate">
            {snapshot.highestCategory?.category ?? "N/A"}
          </p>
          <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
            {formatINR(snapshot.highestCategory?.allTimeGroupPaise ?? 0)} total
          </p>
        </div>

        <div className="surface-card p-5 space-y-1">
          <div className="flex justify-between text-xs text-[var(--text-muted)]">
            <span>Pending Settlements</span>
            <CheckCircle2 className="w-4 h-4 text-amber-warm" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {formatINR(totals.pendingSettlementsTotalPaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {budgetAlerts.length} active budget alert(s)
          </p>
        </div>
      </div>

      {/* AI Narrative + Deterministic Financial Insights */}
      <div className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg inline-flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--primary)]" />
            AI-Generated Financial Insights
          </h2>
          <span className="text-[11px] text-[var(--text-muted)]">
            Numbers computed from database • Explained by {aiSummary.provider === "gemini" ? "Gemini AI" : "HISSA Engine"}
          </span>
        </div>

        <div className="surface-subtle rounded-2xl p-4 space-y-2">
          <p className="text-sm leading-relaxed text-[var(--text)]">{aiSummary.narrative}</p>
          {aiSummary.tips.length > 0 && (
            <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-2 border-t border-[var(--border)]">
              {aiSummary.tips.map((tip, idx) => (
                <li key={idx} className="text-xs text-[var(--text-muted)] flex items-start gap-1.5">
                  <span className="text-[var(--primary)] font-bold">•</span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {snapshot.deterministicInsights.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {snapshot.deterministicInsights.map((ins) => (
              <div key={ins.id} className="rounded-xl border border-[var(--border)] p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{ins.title}</span>
                  <Badge
                    variant={
                      ins.severity === "warning"
                        ? "amber"
                        : ins.severity === "positive"
                        ? "green"
                        : "blue"
                    }
                  >
                    {ins.severity}
                  </Badge>
                </div>
                <p className="text-xs text-[var(--text-muted)]">{ins.description}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Charts: Monthly Trend + Spending Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="surface-card p-5 lg:col-span-6 space-y-3">
          <div>
            <h2 className="font-display font-bold text-base">Monthly Expense Trends</h2>
            <p className="text-xs text-[var(--text-muted)]">Group totals vs. your personal share over 6 months</p>
          </div>
          <MonthlyTrendChart data={snapshot.monthlyTrend} />
        </div>

        <div className="surface-card p-5 lg:col-span-6 space-y-3">
          <div>
            <h2 className="font-display font-bold text-base">Category Spending Comparison</h2>
            <p className="text-xs text-[var(--text-muted)]">This month vs. last month across categories</p>
          </div>
          <CategoryComparisonChart data={comparisonChartData} />
        </div>
      </div>

      {/* Smart Budget Recommendations & Alerts */}
      <div className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg inline-flex items-center gap-2">
              <Target className="w-5 h-5 text-[var(--accent)]" />
              Smart Budget Recommendations &amp; Alerts
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Track usage %, receive overspending warnings, and apply suggested category limits in 1 click.
            </p>
          </div>
          <form onSubmit={saveCustomBudget} className="flex flex-wrap gap-2">
            <select value={bCat} onChange={(e) => setBCat(e.target.value)} className="input-field w-44 text-xs py-1.5">
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              placeholder="Limit ₹"
              value={bLimit}
              onChange={(e) => setBLimit(e.target.value)}
              className="input-field w-28 text-xs py-1.5 tabular-nums"
            />
            <Button type="submit" size="sm">
              Set Budget
            </Button>
          </form>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {snapshot.budgetRecommendations.map((b) => (
            <div key={b.category} className="surface-subtle rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm">{b.category}</span>
                {b.status === "OVER_BUDGET" && (
                  <Badge variant="red">
                    <AlertTriangle className="w-3 h-3" /> Over Budget ({b.usagePct}%)
                  </Badge>
                )}
                {b.status === "APPROACHING" && (
                  <Badge variant="amber">Approaching ({b.usagePct}%)</Badge>
                )}
                {b.status === "OK" && <Badge variant="green">On Track ({b.usagePct}%)</Badge>}
                {b.status === "UNSET" && <Badge variant="neutral">Suggested</Badge>}
              </div>

              <div className="flex justify-between text-xs text-[var(--text-muted)] tabular-nums">
                <span>This month share: {formatINR(b.currentMonthMySharePaise)}</span>
                <span>
                  {b.configuredLimitPaise
                    ? `Limit: ${formatINR(b.configuredLimitPaise)}`
                    : `Avg: ${formatINR(b.avgMonthlyMySharePaise)}`}
                </span>
              </div>

              {b.usagePct !== null && (
                <div className="h-2 rounded-full bg-[var(--card)] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      b.status === "OVER_BUDGET"
                        ? "bg-red-500"
                        : b.status === "APPROACHING"
                        ? "bg-amber-warm"
                        : "bg-[var(--primary)]"
                    }`}
                    style={{ width: `${Math.min(100, b.usagePct)}%` }}
                  />
                </div>
              )}

              <p className="text-[11px] text-[var(--text-muted)] leading-snug">{b.tip}</p>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] font-medium text-[var(--primary)]">
                  Suggested cap: {formatINR(b.suggestedLimitPaise)}/mo
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void applyBudget(b.category, b.suggestedLimitPaise)}
                >
                  Apply Suggested
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Smart Settlement Assistant */}
      <div className="surface-card p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display font-bold text-lg inline-flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[var(--primary)]" />
              Smart Settlement Assistant
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Deterministic minimum-transaction settlement plan showing post-settlement remaining balances.
            </p>
          </div>
          <Badge variant="green">Exact Paise Math</Badge>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {snapshot.settlementPlans.map((plan) => (
            <div key={plan.groupId} className="surface-subtle rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <Link href={`/groups/${plan.groupId}`} className="font-display font-bold text-sm hover:underline">
                  {plan.groupName}
                </Link>
                <Badge variant={plan.suggestions.length === 0 ? "green" : "amber"}>
                  {plan.suggestions.length === 0
                    ? "Settled"
                    : `${plan.suggestions.length} transfer(s)`}
                </Badge>
              </div>

              {plan.suggestions.length === 0 ? (
                <p className="text-xs text-[var(--primary)] font-medium py-2">
                  All balances in this group are ₹0!
                </p>
              ) : (
                <div className="space-y-2">
                  {plan.suggestions.map((s, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-[var(--card)] border border-[var(--border)] p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold flex items-center gap-1.5 flex-wrap">
                          <span>{s.fromName}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span className="text-[var(--primary)]">{s.toName}</span>
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                          After payment: {s.fromName} ({formatINR(s.fromRemainingAfterPaise)}) • {s.toName} ({formatINR(s.toRemainingAfterPaise)})
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-sm tabular-nums">{formatINR(s.amountPaise)}</span>
                        <Button
                          size="sm"
                          onClick={() =>
                            void recordQuickSettlement(
                              plan.groupId,
                              s.fromUserId,
                              s.toUserId,
                              s.amountPaise
                            )
                          }
                        >
                          Settle
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <QuickAddExpenseModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        groups={groupOptions}
        defaultGroupId={groupId || groupOptions[0]?.id}
        currentUserId={snapshot.user.id}
        onSaved={() => void loadData(groupId)}
      />
    </div>
  );
}
