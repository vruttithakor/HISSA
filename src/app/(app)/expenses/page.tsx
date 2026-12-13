"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Filter, Receipt, Search } from "lucide-react";
import { Badge, EmptyState, SkeletonCard } from "@/components/ui/Primitives";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { formatINR } from "@/lib/money";

interface ExpenseRow {
  id: string;
  title: string;
  amountPaise: number;
  category: string;
  paymentMethod: string;
  splitMethod: string;
  expenseDate: string;
  status: string;
  group: { id: string; name: string };
  payers: { user: { id: string; name: string } }[];
  splits: { userId: string; owedPaise: number }[];
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set("search", search.trim());
      if (category !== "ALL") qs.set("category", category);

      const [meRes, expRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/expenses?${qs.toString()}`),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
      }
      if (expRes.ok) {
        const d = await expRes.json();
        setExpenses(d.expenses || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">All Expenses</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Search and filter across every group you belong to.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/export?format=csv"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </a>
          <a
            href="/api/export?format=json"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            JSON
          </a>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search by title or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-9"
          />
        </div>
        <div className="relative sm:w-56">
          <Filter className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field pl-9"
          >
            <option value="ALL">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-6 h-6" />}
          title="No matching expenses"
          description="Try clearing your filters or add a new shared expense from the sidebar."
        />
      ) : (
        <div className="surface-card divide-y divide-[var(--border)]">
          {expenses.map((exp) => {
            const myShare = exp.splits.find((s) => s.userId === currentUserId)?.owedPaise ?? 0;
            return (
              <Link
                key={exp.id}
                href={`/groups/${exp.group.id}`}
                className="flex items-center justify-between gap-4 p-4 hover:bg-[var(--bg-subtle)] transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{exp.title}</span>
                    <Badge variant="green">{exp.group.name}</Badge>
                    <Badge variant="neutral">{exp.category}</Badge>
                    {exp.status !== "ACTIVE" && <Badge variant="amber">{exp.status}</Badge>}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Paid by {exp.payers.map((p) => p.user.name).join(" & ")} via {exp.paymentMethod} •{" "}
                    {new Date(exp.expenseDate).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-sm tabular-nums">{formatINR(exp.amountPaise)}</p>
                  <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                    Your share: {formatINR(myShare)}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
