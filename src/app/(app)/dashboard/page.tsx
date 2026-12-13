"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  PiggyBank,
  Plus,
  Send,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { Badge, Button, EmptyState, SkeletonCard } from "@/components/ui/Primitives";
import { CategoryBreakdownChart, MonthlyTrendChart } from "@/components/DashboardCharts";
import { QuickAddExpenseModal, SimpleGroupOption } from "@/components/QuickAddExpenseModal";
import { formatINR } from "@/lib/money";

interface DashboardPayload {
  summary: {
    totalIOwePaise: number;
    totalOwedToMePaise: number;
    netGroupBalancePaise: number;
    totalGroupSpendingPaise: number;
    myMonthlySpendingPaise: number;
    personalLentOutstandingPaise: number;
    personalBorrowedOutstandingPaise: number;
    pendingRequestsCount: number;
  };
  groups: {
    id: string;
    name: string;
    type: string;
    memberCount: number;
    totalSpentPaise: number;
    myBalancePaise: number;
    tripDestination?: string | null;
  }[];
  recentTransactions: {
    id: string;
    title: string;
    amountPaise: number;
    mySharePaise: number;
    category: string;
    paymentMethod: string;
    expenseDate: string;
    groupId: string;
    groupName: string;
    paidByNames: string[];
  }[];
  paymentRequests: {
    id: string;
    amountPaise: number;
    reason: string;
    status: string;
    fromUser: { id: string; name: string };
    toUser: { id: string; name: string };
    group?: { id: string; name: string } | null;
  }[];
  upcomingRecurring: {
    id: string;
    title: string;
    amountPaise: number;
    nextDueDate: string;
    group: { id: string; name: string };
  }[];
  contributionReminders: {
    fundId: string;
    fundName: string;
    groupId: string;
    groupName: string;
    defaultContributionPaise: number;
    myStatus: string;
  }[];
  monthlyChartData: { label: string; groupRupees: number; myShareRupees: number }[];
  categoryChartData: { category: string; amountPaise: number; amountRupees: number }[];
  insights: { id: string; severity: string; title: string; description: string }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [userName, setUserName] = useState<string>("");
  const [groupOptions, setGroupOptions] = useState<SimpleGroupOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [meRes, dashRes] = await Promise.all([fetch("/api/auth/me"), fetch("/api/dashboard")]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
        setUserName(me.user.name);
      }
      if (dashRes.ok) {
        const d: DashboardPayload = await dashRes.json();
        setData(d);
        const detailed = await Promise.all(
          d.groups.map(async (g) => {
            const res = await fetch(`/api/groups/${g.id}`);
            if (!res.ok) return { id: g.id, name: g.name, type: g.type, members: [] };
            const ledger = await res.json();
            return {
              id: g.id,
              name: g.name,
              type: g.type,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: (ledger.group?.members || []).filter((m: any) => m.isActive).map((m: any) => m.user),
            };
          })
        );
        setGroupOptions(detailed);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <SkeletonCard />
      </div>
    );
  }

  const { summary } = data;
  const firstName = userName.split(" ")[0] || "Friend";

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            Hey {firstName}, here&apos;s your Hissa
          </h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {summary.netGroupBalancePaise > 0
              ? `Friends owe you ${formatINR(summary.netGroupBalancePaise)} net across your groups.`
              : summary.netGroupBalancePaise < 0
              ? `You owe ${formatINR(Math.abs(summary.netGroupBalancePaise))} net across your groups.`
              : "You're all settled across every group!"}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setAddOpen(true)} size="sm">
            <Plus className="w-4 h-4" />
            Add Expense
          </Button>
          <Link
            href="/groups?new=1"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <Users className="w-3.5 h-3.5" />
            Create Group
          </Link>
          <Link
            href="/requests?new=1"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <Send className="w-3.5 h-3.5" />
            Request Money
          </Link>
          <Link
            href={data.groups[0] ? `/groups/${data.groups[0].id}?tab=settlements` : "/groups"}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Settle Up
          </Link>
          <Link
            href="/funds"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <PiggyBank className="w-3.5 h-3.5" />
            Add Contribution
          </Link>
        </div>
      </div>

      {/* Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Total I Owe</span>
            <ArrowUpRight className="w-4 h-4 text-amber-warm" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[var(--text)]">
            {formatINR(summary.totalIOwePaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Plus {formatINR(summary.personalBorrowedOutstandingPaise)} personal borrowed
          </p>
        </div>

        <div className="surface-card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Others Owe Me</span>
            <ArrowDownLeft className="w-4 h-4 text-forest-500" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums text-[var(--primary)]">
            {formatINR(summary.totalOwedToMePaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Plus {formatINR(summary.personalLentOutstandingPaise)} personal loans lent
          </p>
        </div>

        <div className="surface-card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>My Monthly Spending</span>
            <Wallet className="w-4 h-4 text-[var(--primary)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {formatINR(summary.myMonthlySpendingPaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">Your exact share this month</p>
        </div>

        <div className="surface-card p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Total Group Spending</span>
            <TrendingUp className="w-4 h-4 text-[var(--accent)]" />
          </div>
          <p className="font-display text-2xl font-bold tabular-nums">
            {formatINR(summary.totalGroupSpendingPaise)}
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            Across {data.groups.length} active groups • {summary.pendingRequestsCount} open requests
          </p>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="surface-card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base">Monthly Expense Trend</h2>
              <p className="text-xs text-[var(--text-muted)]">Group totals vs. your personal share</p>
            </div>
            <Badge variant="green">Live Ledger</Badge>
          </div>
          <MonthlyTrendChart data={data.monthlyChartData} />
        </div>

        <div className="surface-card p-5 lg:col-span-5 space-y-3">
          <div>
            <h2 className="font-display font-bold text-base">Category Spending</h2>
            <p className="text-xs text-[var(--text-muted)]">Where your shared money went</p>
          </div>
          <CategoryBreakdownChart data={data.categoryChartData} />
        </div>
      </div>

      {/* Active Groups & Smart Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base">Active Groups</h2>
            <Link href="/groups" className="text-xs font-medium text-[var(--primary)] hover:underline">
              View all
            </Link>
          </div>

          {data.groups.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="No groups yet"
              description="Create a roommate, hostel, or travel group to start tracking shared expenses."
              action={
                <Link
                  href="/groups?new=1"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--primary)] text-white text-xs font-semibold"
                >
                  Create your first group
                </Link>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {data.groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/groups/${g.id}`}
                  className="surface-card p-4 hover:border-[var(--primary)] transition-colors flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="neutral">{g.type}</Badge>
                      <h3 className="font-display font-bold text-sm mt-2">{g.name}</h3>
                      <p className="text-xs text-[var(--text-muted)]">
                        {g.memberCount} members • Total {formatINR(g.totalSpentPaise)}
                      </p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </div>
                  <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between text-xs">
                    <span className="text-[var(--text-muted)]">Your balance</span>
                    <span
                      className={`font-bold tabular-nums ${
                        g.myBalancePaise > 0
                          ? "text-[var(--primary)]"
                          : g.myBalancePaise < 0
                          ? "text-amber-warm"
                          : "text-[var(--text-muted)]"
                      }`}
                    >
                      {g.myBalancePaise === 0
                        ? "All settled!"
                        : g.myBalancePaise > 0
                        ? `Gets back ${formatINR(g.myBalancePaise)}`
                        : `Owes ${formatINR(Math.abs(g.myBalancePaise))}`}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Reminders & Smart Insights */}
        <div className="lg:col-span-5 space-y-4">
          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                Smart Insights
              </h2>
              <Link href="/insights" className="text-xs font-medium text-[var(--primary)] hover:underline">
                Ask Assistant
              </Link>
            </div>
            {data.insights.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Log a few expenses to unlock spending insights.</p>
            ) : (
              <div className="space-y-2.5">
                {data.insights.slice(0, 3).map((ins) => (
                  <div key={ins.id} className="surface-subtle rounded-xl p-3">
                    <p className="text-xs font-semibold text-[var(--text)]">{ins.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{ins.description}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base inline-flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[var(--accent)]" />
                Upcoming &amp; Reminders
              </h2>
              <Link href="/recurring" className="text-xs font-medium text-[var(--primary)] hover:underline">
                Manage
              </Link>
            </div>
            <div className="space-y-2">
              {data.upcomingRecurring.slice(0, 3).map((rec) => (
                <div key={rec.id} className="flex items-center justify-between text-xs py-1.5 border-b border-[var(--border)] last:border-none">
                  <div>
                    <p className="font-medium">{rec.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {rec.group.name} • Due {new Date(rec.nextDueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums">{formatINR(rec.amountPaise)}</span>
                </div>
              ))}
              {data.contributionReminders
                .filter((c) => c.myStatus === "PENDING")
                .map((c) => (
                  <Link
                    key={c.fundId}
                    href="/funds"
                    className="flex items-center justify-between text-xs py-1.5 text-amber-warm hover:underline"
                  >
                    <span>Contribution due: {c.fundName}</span>
                    <span className="font-semibold tabular-nums">{formatINR(c.defaultContributionPaise)}</span>
                  </Link>
                ))}
              {data.upcomingRecurring.length === 0 && data.contributionReminders.length === 0 && (
                <p className="text-xs text-[var(--text-muted)]">No upcoming recurring bills or dues.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pending Payment Requests & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="surface-card p-5 lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base inline-flex items-center gap-1.5">
              <HandCoins className="w-4 h-4 text-[var(--primary)]" />
              Pending Requests
            </h2>
            <Link href="/requests" className="text-xs font-medium text-[var(--primary)] hover:underline">
              Open Requests
            </Link>
          </div>
          {data.paymentRequests.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No pending payment requests right now.</p>
          ) : (
            <div className="space-y-2.5">
              {data.paymentRequests.slice(0, 4).map((pr) => (
                <Link
                  key={pr.id}
                  href="/requests"
                  className="block surface-subtle rounded-xl p-3 hover:border-[var(--primary)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">{pr.reason}</span>
                    <Badge variant={pr.status === "PAYMENT_REPORTED" ? "amber" : "neutral"}>
                      {pr.status.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] mt-1">
                    <span>
                      {pr.fromUser.name} → {pr.toUser.name}
                    </span>
                    <span className="font-bold text-[var(--text)] tabular-nums">
                      {formatINR(pr.amountPaise)}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card p-5 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base">Recent Transactions</h2>
            <Link href="/expenses" className="text-xs font-medium text-[var(--primary)] hover:underline">
              All expenses
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No shared expenses recorded yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              {data.recentTransactions.slice(0, 6).map((tx) => (
                <Link
                  key={tx.id}
                  href={`/groups/${tx.groupId}`}
                  className="flex items-center justify-between gap-3 py-2.5 hover:bg-[var(--bg-subtle)] -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{tx.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      {tx.groupName} • Paid by {tx.paidByNames.join(", ")} •{" "}
                      {new Date(tx.expenseDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-semibold tabular-nums">{formatINR(tx.amountPaise)}</p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Your share: {formatINR(tx.mySharePaise)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <QuickAddExpenseModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        groups={groupOptions}
        currentUserId={currentUserId}
        onSaved={() => void loadData()}
      />
    </div>
  );
}
