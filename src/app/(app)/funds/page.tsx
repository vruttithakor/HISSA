"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowDownCircle, Check, Info, PiggyBank, Plus, X } from "lucide-react";
import { Avatar, Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { formatINR, toPaise } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";

interface FundItem {
  id: string;
  name: string;
  description: string | null;
  ruleType: string;
  targetAmountPaise: number;
  defaultContributionPaise: number;
  totalContributedPaise: number;
  totalWithdrawnPaise: number;
  virtualBalancePaise: number;
  group: {
    id: string;
    name: string;
    members: { user: { id: string; name: string; avatarColor: string } }[];
  };
  contributions: {
    id: string;
    userId: string;
    amountPaise: number;
    periodLabel: string;
    status: string;
    note: string | null;
    user: { id: string; name: string; avatarColor: string };
  }[];
  transactions: {
    id: string;
    type: string;
    amountPaise: number;
    description: string;
    status: string;
    requestedById: string;
    requestedBy: { id: string; name: string };
  }[];
}

export default function FundsPage() {
  const { toast } = useToast();
  const [funds, setFunds] = useState<FundItem[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [fundName, setFundName] = useState("");
  const [ruleType, setRuleType] = useState("MONTHLY");
  const [targetAmount, setTargetAmount] = useState("5000");
  const [defaultContribution, setDefaultContribution] = useState("1000");

  const [contribModal, setContribModal] = useState<FundItem | null>(null);
  const [contribAmount, setContribAmount] = useState("1000");
  const [periodLabel, setPeriodLabel] = useState("December 2026");

  const [withdrawModal, setWithdrawModal] = useState<FundItem | null>(null);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawDesc, setWithdrawDesc] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, fRes, gRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/funds"),
        fetch("/api/groups"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
      }
      if (fRes.ok) {
        const f = await fRes.json();
        setFunds(f.funds || []);
      }
      if (gRes.ok) {
        const g = await gRes.json();
        setGroups(g.groups || []);
        if (g.groups?.[0] && !groupId) setGroupId(g.groups[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateFund = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/funds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          name: fundName,
          ruleType,
          targetAmountPaise: toPaise(targetAmount || "0"),
          defaultContributionPaise: toPaise(defaultContribution || "0"),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        toast(j.error || "Could not create fund", "error");
        return;
      }
      toast("Common fund created!", "success");
      setNewOpen(false);
      setFundName("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const submitContribution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contribModal) return;
    try {
      const res = await fetch(`/api/funds/${contribModal.id}/contribute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountPaise: toPaise(contribAmount),
          periodLabel,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j.error || "Failed to record contribution", "error");
        return;
      }
      toast("Contribution recorded in virtual pool ledger!", "success");
      setContribModal(null);
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const submitWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawModal) return;
    try {
      const res = await fetch(`/api/funds/${withdrawModal.id}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST",
          amountPaise: toPaise(withdrawAmount),
          description: withdrawDesc,
        }),
      });
      const j = await res.json();
      if (!res.ok) {
        toast(j.error || "Withdrawal request failed", "error");
        return;
      }
      toast("Withdrawal request submitted for member approval!", "success");
      setWithdrawModal(null);
      setWithdrawAmount("");
      setWithdrawDesc("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const handleWithdrawalDecision = async (fundId: string, transactionId: string, action: "APPROVE" | "REJECT") => {
    const res = await fetch(`/api/funds/${fundId}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, transactionId }),
    });
    if (res.ok) {
      toast(action === "APPROVE" ? "Withdrawal approved!" : "Withdrawal rejected", "info");
      void loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Group Contributions &amp; Common Fund</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Track shared pools for groceries, water cans, hostel events, or mess funds.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="w-4 h-4" />
          New Common Fund
        </Button>
      </div>

      {/* Mandatory Virtual Ledger Transparency Banner */}
      <div className="surface-subtle rounded-2xl p-4 flex items-start gap-3 text-xs text-[var(--text-muted)]">
        <Info className="w-4 h-4 text-[var(--primary)] shrink-0 mt-0.5" />
        <p>
          <strong className="text-[var(--text)]">Virtual Accounting Ledger:</strong> Common fund balances
          reflect member-reported contributions and approved expenses for transparent group accounting. HISSA does
          not hold, custody, or accept real-money deposits.
        </p>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : funds.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="w-6 h-6" />}
          title="No common funds yet"
          description="Set up a daily, weekly, or monthly contribution rule for your flat or hostel group."
          action={<Button onClick={() => setNewOpen(true)}>Create Common Fund</Button>}
        />
      ) : (
        <div className="space-y-6">
          {funds.map((fund) => {
            const pct =
              fund.targetAmountPaise > 0
                ? Math.min(100, Math.round((fund.totalContributedPaise / fund.targetAmountPaise) * 100))
                : 0;
            return (
              <div key={fund.id} className="surface-card p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="green">{fund.ruleType} RULE</Badge>
                      <span className="text-xs text-[var(--text-muted)]">{fund.group.name}</span>
                    </div>
                    <h2 className="font-display text-xl font-bold mt-1">{fund.name}</h2>
                    {fund.description && <p className="text-xs text-[var(--text-muted)] mt-0.5">{fund.description}</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setContribModal(fund);
                        setContribAmount((fund.defaultContributionPaise / 100 || 500).toString());
                      }}
                    >
                      <Plus className="w-4 h-4" />
                      Add Contribution
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setWithdrawModal(fund)}>
                      <ArrowDownCircle className="w-4 h-4" />
                      Request Withdrawal
                    </Button>
                  </div>
                </div>

                {/* Progress & Ledger Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Virtual Pool Balance</p>
                    <p className="font-display text-xl font-bold text-[var(--primary)] tabular-nums">
                      {formatINR(fund.virtualBalancePaise)}
                    </p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Total Contributed</p>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {formatINR(fund.totalContributedPaise)}
                    </p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Approved Withdrawals</p>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {formatINR(fund.totalWithdrawnPaise)}
                    </p>
                  </div>
                </div>

                {fund.targetAmountPaise > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-[var(--text-muted)]">
                      <span>Target Progress ({pct}%)</span>
                      <span>
                        {formatINR(fund.totalContributedPaise)} / {formatINR(fund.targetAmountPaise)}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div className="h-full bg-[var(--primary)] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )}

                {/* Member Contributions */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Member Contributions
                    </h3>
                    <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl px-3">
                      {fund.contributions.map((c) => (
                        <div key={c.id} className="py-2.5 flex items-center justify-between text-xs gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar name={c.user.name} color={c.user.avatarColor} size="sm" />
                            <div className="min-w-0">
                              <p className="font-medium truncate">{c.user.name}</p>
                              <p className="text-[11px] text-[var(--text-muted)]">
                                {c.periodLabel}
                                {c.note ? ` • ${c.note}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge
                              variant={
                                c.status === "PAID" || c.status === "OVERPAID" ? "green" : "amber"
                              }
                            >
                              {c.status}
                            </Badge>
                            <span className="font-bold tabular-nums">{formatINR(c.amountPaise)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Pool Transactions &amp; Approvals
                    </h3>
                    <div className="divide-y divide-[var(--border)] border border-[var(--border)] rounded-xl px-3">
                      {fund.transactions.map((t) => (
                        <div key={t.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-medium truncate">{t.description}</p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              By {t.requestedBy.name} • {t.status}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold tabular-nums">{formatINR(t.amountPaise)}</span>
                            {t.status === "PENDING" && t.requestedById !== currentUserId && (
                              <>
                                <button
                                  onClick={() => handleWithdrawalDecision(fund.id, t.id, "APPROVE")}
                                  className="p-1 rounded-lg bg-[var(--mint)] text-[var(--mint-text)]"
                                  title="Approve withdrawal"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleWithdrawalDecision(fund.id, t.id, "REJECT")}
                                  className="p-1 rounded-lg bg-red-100 text-red-700"
                                  title="Reject withdrawal"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Create Common Fund" maxWidth="max-w-md">
        <form onSubmit={handleCreateFund} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Group</label>
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)} className="input-field" required>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Fund Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Monthly Water & Milk Pool"
              value={fundName}
              onChange={(e) => setFundName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Rule Type</label>
            <select value={ruleType} onChange={(e) => setRuleType(e.target.value)} className="input-field">
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
              <option value="FIXED">Fixed</option>
              <option value="CUSTOM">Custom</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Target Pool (₹)</label>
              <input
                type="number"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Per Member (₹)</label>
              <input
                type="number"
                value={defaultContribution}
                onChange={(e) => setDefaultContribution(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Fund</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(contribModal)}
        onClose={() => setContribModal(null)}
        title="Record Contribution"
        maxWidth="max-w-md"
      >
        <form onSubmit={submitContribution} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              value={contribAmount}
              onChange={(e) => setContribAmount(e.target.value)}
              className="input-field font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Period Label</label>
            <input
              type="text"
              required
              value={periodLabel}
              onChange={(e) => setPeriodLabel(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setContribModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Record Contribution</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(withdrawModal)}
        onClose={() => setWithdrawModal(null)}
        title="Request Fund Withdrawal"
        subtitle="Other group members can approve or reject this request."
        maxWidth="max-w-md"
      >
        <form onSubmit={submitWithdrawal} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
              className="input-field font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Purpose</label>
            <input
              type="text"
              required
              placeholder="e.g. Monthly drinking water cans"
              value={withdrawDesc}
              onChange={(e) => setWithdrawDesc(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setWithdrawModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Submit Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
