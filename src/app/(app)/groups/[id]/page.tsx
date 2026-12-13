"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Copy,
  Download,
  Flag,
  History,
  Lock,
  Plus,
  Receipt,
  Search,
  Settings,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { Avatar, Badge, Button, ConfirmDialog, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { QuickAddExpenseModal } from "@/components/QuickAddExpenseModal";
import { formatCurrencyMinor, formatINR, toPaise } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";

interface LedgerResponse {
  group: {
    id: string;
    name: string;
    description: string | null;
    type: string;
    status: string;
    inviteCode: string;
    tripDestination: string | null;
    tripBudgetPaise: number | null;
    members: {
      id: string;
      userId: string;
      role: string;
      weightDays: number;
      isActive: boolean;
      joinedAt: string;
      user: { id: string; name: string; email: string; avatarColor: string; phone: string | null };
    }[];
    expenses: {
      id: string;
      title: string;
      description: string | null;
      amountPaise: number;
      originalAmountMinor: number | null;
      originalCurrency: string;
      category: string;
      paymentMethod: string;
      splitMethod: string;
      expenseDate: string;
      status: string;
      notes: string | null;
      payers: { userId: string; paidPaise: number; user: { id: string; name: string; avatarColor: string } }[];
      splits: { userId: string; owedPaise: number; user: { id: string; name: string; avatarColor: string } }[];
      receipts: { id: string; fileName: string; dataUrl: string; ocrText: string | null }[];
    }[];
    settlements: {
      id: string;
      fromUserId: string;
      toUserId: string;
      amountPaise: number;
      paymentMethod: string;
      referenceNote: string | null;
      settledAt: string;
      fromUser: { id: string; name: string };
      toUser: { id: string; name: string };
    }[];
    activityLogs: {
      id: string;
      action: string;
      detailsJson: string;
      createdAt: string;
      actor: { id: string; name: string };
    }[];
  };
  balances: {
    userId: string;
    totalPaidPaise: number;
    totalOwedPaise: number;
    netBalancePaise: number;
    user: { id: string; name: string; email: string; avatarColor: string };
  }[];
  suggestions: {
    fromUserId: string;
    toUserId: string;
    amountPaise: number;
    fromUser: { id: string; name: string; avatarColor: string };
    toUser: { id: string; name: string; avatarColor: string };
  }[];
  totalSpentPaise: number;
  zeroSumCheckPaise: number;
}

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const [ledger, setLedger] = useState<LedgerResponse | null>(null);
  const [currentUserId, setCurrentUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"expenses" | "settlements" | "members" | "activity">(
    (searchParams.get("tab") as "expenses" | "settlements") || "expenses"
  );

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");

  // Modals
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [settleModal, setSettleModal] = useState<{
    fromUserId: string;
    toUserId: string;
    amountRupees: string;
  } | null>(null);
  const [settleMethod, setSettleMethod] = useState("UPI");
  const [settleRef, setSettleRef] = useState("");

  const [selectedExpense, setSelectedExpense] = useState<LedgerResponse["group"]["expenses"][number] | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [disputeReason, setDisputeReason] = useState("");

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [editGroupOpen, setEditGroupOpen] = useState(false);
  const [groupNameEdit, setGroupNameEdit] = useState("");
  const [groupDescEdit, setGroupDescEdit] = useState("");
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const loadLedger = useCallback(async () => {
    try {
      const [meRes, ledRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch(`/api/groups/${params.id}`),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
      }
      if (ledRes.ok) {
        const d: LedgerResponse = await ledRes.json();
        setLedger(d);
        setGroupNameEdit(d.group.name);
        setGroupDescEdit(d.group.description || "");
      } else {
        toast("Could not load group", "error");
        router.push("/groups");
      }
    } finally {
      setLoading(false);
    }
  }, [params.id, router, toast]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  if (loading || !ledger) {
    return (
      <div className="space-y-4">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  const { group, balances, suggestions, totalSpentPaise } = ledger;
  const activeMembers = group.members.filter((m) => m.isActive);
  const myMembership = group.members.find((m) => m.userId === currentUserId);
  const isAdmin = myMembership?.role === "ADMIN";
  const myBalance = balances.find((b) => b.userId === currentUserId)?.netBalancePaise ?? 0;

  const filteredExpenses = group.expenses.filter((exp) => {
    if (catFilter !== "ALL" && exp.category !== catFilter) return false;
    if (searchTerm.trim() && !exp.title.toLowerCase().includes(searchTerm.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const recordSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleModal) return;
    try {
      const amountPaise = toPaise(settleModal.amountRupees);
      const res = await fetch("/api/settlements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId: group.id,
          fromUserId: settleModal.fromUserId,
          toUserId: settleModal.toUserId,
          amountPaise,
          paymentMethod: settleMethod,
          referenceNote: settleRef || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Settlement failed", "error");
        return;
      }
      toast("Settlement recorded! Group balances updated.", "success");
      setSettleModal(null);
      setSettleRef("");
      void loadLedger();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid settlement amount", "error");
    }
  };

  const handleSaveExpenseEdit = async () => {
    if (!selectedExpense) return;
    const res = await fetch(`/api/expenses/${selectedExpense.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: editTitle, notes: editNotes }),
    });
    if (res.ok) {
      toast("Expense updated", "success");
      setSelectedExpense(null);
      void loadLedger();
    } else {
      toast("Could not update expense", "error");
    }
  };

  const handleCancelExpense = async () => {
    if (!selectedExpense) return;
    const res = await fetch(`/api/expenses/${selectedExpense.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "CANCELLED" }),
    });
    if (res.ok) {
      toast("Expense cancelled — balances recalculated", "info");
      setSelectedExpense(null);
      void loadLedger();
    }
  };

  const handleDisputeExpense = async () => {
    if (!selectedExpense || !disputeReason.trim()) {
      toast("Enter a short reason for flagging this expense", "error");
      return;
    }
    const res = await fetch(`/api/expenses/${selectedExpense.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "DISPUTED", disputeReason }),
    });
    if (res.ok) {
      toast("Expense flagged for review", "info");
      setDisputeReason("");
      setSelectedExpense(null);
      void loadLedger();
    }
  };

  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/groups/${group.id}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || "Could not add member", "error");
      return;
    }
    toast(json.message || "Member added to group!", "success");
    setInviteEmail("");
    setInviteModalOpen(false);
    void loadLedger();
  };

  const toggleMemberRole = async (uid: string, currentRole: string) => {
    const nextRole = currentRole === "ADMIN" ? "MEMBER" : "ADMIN";
    const res = await fetch(`/api/groups/${group.id}/members`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: uid, role: nextRole }),
    });
    if (res.ok) {
      toast(`Updated role to ${nextRole}`, "success");
      void loadLedger();
    }
  };

  const removeMember = async (uid: string) => {
    const res = await fetch(`/api/groups/${group.id}/members?userId=${uid}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || "Could not remove member", "error");
      return;
    }
    toast(uid === currentUserId ? "You left the group" : "Member removed", "info");
    if (uid === currentUserId) router.push("/groups");
    else void loadLedger();
  };

  const copyInvite = () => {
    const url = `${window.location.origin}/join/${group.inviteCode}`;
    navigator.clipboard?.writeText(url);
    toast(`Copied invite link (${group.inviteCode})!`, "success");
  };

  const handleUpdateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/groups/${group.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: groupNameEdit, description: groupDescEdit }),
    });
    if (res.ok) {
      toast("Group settings saved", "success");
      setEditGroupOpen(false);
      void loadLedger();
    }
  };

  const handleToggleGroupClose = async () => {
    const nextStatus = group.status === "CLOSED" ? "ACTIVE" : "CLOSED";
    const res = await fetch(`/api/groups/${group.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      toast(nextStatus === "CLOSED" ? "Group closed (historical balances preserved)" : "Group reopened", "info");
      setConfirmCloseOpen(false);
      void loadLedger();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="surface-card p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="green">{group.type}</Badge>
            {group.status === "CLOSED" && <Badge variant="red">CLOSED</Badge>}
            <button
              onClick={copyInvite}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--bg-subtle)] border border-[var(--border)] hover:border-[var(--primary)]"
            >
              {group.inviteCode}
              <Copy className="w-3 h-3" />
            </button>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">{group.name}</h1>
          {group.description && <p className="text-sm text-[var(--text-muted)]">{group.description}</p>}
          <p className="text-xs text-[var(--text-muted)]">
            {activeMembers.length} active members • Total group spend{" "}
            <span className="font-semibold text-[var(--text)]">{formatINR(totalSpentPaise)}</span>
            {group.tripBudgetPaise ? ` / Budget ${formatINR(group.tripBudgetPaise)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {group.status !== "CLOSED" && (
            <Button onClick={() => setAddExpenseOpen(true)}>
              <Plus className="w-4 h-4" />
              Add Expense
            </Button>
          )}
          <Button
            variant="secondary"
            onClick={() => {
              const first = suggestions[0];
              setSettleModal({
                fromUserId: first?.fromUserId || currentUserId,
                toUserId: first?.toUserId || activeMembers.find((m) => m.userId !== currentUserId)?.userId || currentUserId,
                amountRupees: first ? (first.amountPaise / 100).toString() : "",
              });
            }}
          >
            <CheckCircle2 className="w-4 h-4" />
            Settle Up
          </Button>
          <a
            href={`/api/export?format=csv&groupId=${group.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-medium border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)]"
          >
            <Download className="w-4 h-4" />
            CSV
          </a>
          {isAdmin && (
            <Button variant="secondary" onClick={() => setEditGroupOpen(true)}>
              <Settings className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Friendly Balance Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="surface-card p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base">Member Balances</h2>
            <span className="text-[11px] text-[var(--text-muted)]">
              Ledger checksum: {formatINR(ledger.zeroSumCheckPaise)} ✓
            </span>
          </div>
          <div className="space-y-2">
            {balances.map((b) => (
              <div key={b.userId} className="flex items-center justify-between py-1.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar name={b.user.name} color={b.user.avatarColor} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {b.userId === currentUserId ? `${b.user.name} (You)` : b.user.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Paid {formatINR(b.totalPaidPaise)} • Share {formatINR(b.totalOwedPaise)}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-sm font-bold tabular-nums ${
                    b.netBalancePaise > 0
                      ? "text-[var(--primary)]"
                      : b.netBalancePaise < 0
                      ? "text-amber-warm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {b.netBalancePaise > 0
                    ? `+${formatINR(b.netBalancePaise)}`
                    : b.netBalancePaise < 0
                    ? formatINR(b.netBalancePaise)
                    : "Settled"}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Automatic Settlement Suggestions */}
        <div className="surface-card p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-bold text-base">Suggested Minimum Settlements</h2>
              <p className="text-xs text-[var(--text-muted)]">
                {myBalance === 0
                  ? "You're all settled in this group!"
                  : myBalance > 0
                  ? `You should receive ${formatINR(myBalance)} overall.`
                  : `You owe ${formatINR(Math.abs(myBalance))} overall.`}
              </p>
            </div>
            <Badge variant="amber">Suggested Plan</Badge>
          </div>

          {suggestions.length === 0 ? (
            <div className="py-8 text-center text-sm text-[var(--primary)] font-medium">
              All balances are zero — everyone is settled up!
            </div>
          ) : (
            <div className="space-y-2.5">
              {suggestions.map((s, idx) => (
                <div
                  key={`${s.fromUserId}-${s.toUserId}-${idx}`}
                  className="surface-subtle rounded-xl p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span className="font-semibold truncate">{s.fromUser?.name}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <span className="font-semibold text-[var(--primary)] truncate">{s.toUser?.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold tabular-nums text-sm">{formatINR(s.amountPaise)}</span>
                    <Button
                      size="sm"
                      onClick={() =>
                        setSettleModal({
                          fromUserId: s.fromUserId,
                          toUserId: s.toUserId,
                          amountRupees: (s.amountPaise / 100).toString(),
                        })
                      }
                    >
                      Record
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[var(--border)] overflow-x-auto">
        {[
          { id: "expenses", label: `Expenses (${group.expenses.length})`, icon: Receipt },
          { id: "settlements", label: `Settlements (${group.settlements.length})`, icon: CheckCircle2 },
          { id: "members", label: `Members (${activeMembers.length})`, icon: Users },
          { id: "activity", label: "Audit Trail", icon: History },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? "border-[var(--primary)] text-[var(--primary)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content: Expenses */}
      {tab === "expenses" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-3 text-[var(--text-muted)]" />
              <input
                type="text"
                placeholder="Search group expenses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-field pl-9"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="input-field sm:w-52"
            >
              <option value="ALL">All Categories</option>
              {Array.from(new Set(group.expenses.map((e) => e.category))).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="surface-card divide-y divide-[var(--border)]">
            {filteredExpenses.length === 0 ? (
              <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                No expenses match your filter.
              </div>
            ) : (
              filteredExpenses.map((exp) => {
                const mySplit = exp.splits.find((s) => s.userId === currentUserId)?.owedPaise ?? 0;
                return (
                  <button
                    key={exp.id}
                    type="button"
                    onClick={() => {
                      setSelectedExpense(exp);
                      setEditTitle(exp.title);
                      setEditNotes(exp.notes || "");
                    }}
                    className="w-full text-left p-4 hover:bg-[var(--bg-subtle)] transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-semibold text-sm ${
                            exp.status === "CANCELLED" ? "line-through opacity-60" : ""
                          }`}
                        >
                          {exp.title}
                        </span>
                        <Badge variant="neutral">{exp.category}</Badge>
                        <Badge variant="neutral">{exp.splitMethod}</Badge>
                        {exp.status === "DISPUTED" && <Badge variant="red">Disputed</Badge>}
                        {exp.status === "CANCELLED" && <Badge variant="amber">Cancelled</Badge>}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Paid by {exp.payers.map((p) => `${p.user.name} (${formatINR(p.paidPaise)})`).join(" + ")} •{" "}
                        {new Date(exp.expenseDate).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm tabular-nums">{formatINR(exp.amountPaise)}</p>
                      {exp.originalCurrency !== "INR" && exp.originalAmountMinor && (
                        <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          {formatCurrencyMinor(exp.originalAmountMinor, exp.originalCurrency)}
                        </p>
                      )}
                      <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                        Your share: {formatINR(mySplit)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Tab Content: Settlements */}
      {tab === "settlements" && (
        <div className="surface-card divide-y divide-[var(--border)]">
          {group.settlements.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              No confirmed settlements recorded yet.
            </div>
          ) : (
            group.settlements.map((st) => (
              <div key={st.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium">
                    <span className="font-semibold">{st.fromUser.name}</span> paid{" "}
                    <span className="font-semibold text-[var(--primary)]">{st.toUser.name}</span>
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {st.paymentMethod} •{" "}
                    {new Date(st.settledAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    {st.referenceNote ? ` • ${st.referenceNote}` : ""}
                  </p>
                </div>
                <Badge variant="green">{formatINR(st.amountPaise)} Confirmed</Badge>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab Content: Members */}
      {tab === "members" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-[var(--text-muted)]">
              Manage roles, mid-month stay weights, or invite new friends.
            </p>
            {isAdmin && (
              <Button size="sm" onClick={() => setInviteModalOpen(true)}>
                <UserPlus className="w-4 h-4" />
                Add / Invite Member
              </Button>
            )}
          </div>
          <div className="surface-card divide-y divide-[var(--border)]">
            {activeMembers.map((m) => (
              <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Avatar name={m.user.name} color={m.user.avatarColor} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{m.user.name}</span>
                      <Badge variant={m.role === "ADMIN" ? "green" : "neutral"}>{m.role}</Badge>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {m.user.email} • Stay weight: {m.weightDays} days
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {isAdmin && m.userId !== currentUserId && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => toggleMemberRole(m.userId, m.role)}
                      >
                        <Shield className="w-3.5 h-3.5" />
                        {m.role === "ADMIN" ? "Make Member" : "Make Admin"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeMember(m.userId)}
                        className="text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </>
                  )}
                  {m.userId === currentUserId && (
                    <Button size="sm" variant="secondary" onClick={() => removeMember(m.userId)}>
                      Leave Group
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab Content: Activity Audit Trail */}
      {tab === "activity" && (
        <div className="surface-card divide-y divide-[var(--border)]">
          {group.activityLogs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">No activity logged yet.</div>
          ) : (
            group.activityLogs.map((log) => (
              <div key={log.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-semibold">{log.actor.name}</span>{" "}
                  <span className="text-[var(--text-muted)]">{log.action.toLowerCase().replace(/_/g, " ")}</span>
                </div>
                <span className="text-[var(--text-muted)] tabular-nums">
                  {new Date(log.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Record Settlement Modal */}
      <Modal
        open={Boolean(settleModal)}
        onClose={() => setSettleModal(null)}
        title="Record Confirmed Payment"
        subtitle="Creates a permanent settlement record and recalculates group balances."
        maxWidth="max-w-md"
      >
        {settleModal && (
          <form onSubmit={recordSettlement} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">Who Paid</label>
                <select
                  value={settleModal.fromUserId}
                  onChange={(e) => setSettleModal({ ...settleModal, fromUserId: e.target.value })}
                  className="input-field"
                >
                  {activeMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">Who Received</label>
                <select
                  value={settleModal.toUserId}
                  onChange={(e) => setSettleModal({ ...settleModal, toUserId: e.target.value })}
                  className="input-field"
                >
                  {activeMembers.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.user.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                value={settleModal.amountRupees}
                onChange={(e) => setSettleModal({ ...settleModal, amountRupees: e.target.value })}
                className="input-field font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Payment Method</label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value)}
                className="input-field"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">UTR / Reference Note (Optional)</label>
              <input
                type="text"
                placeholder="e.g. GPay UTR 519283"
                value={settleRef}
                onChange={(e) => setSettleRef(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setSettleModal(null)}>
                Cancel
              </Button>
              <Button type="submit">Confirm Settlement</Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Expense Details & Edit Modal */}
      <Modal
        open={Boolean(selectedExpense)}
        onClose={() => setSelectedExpense(null)}
        title="Expense Details"
        subtitle={selectedExpense ? `${selectedExpense.category} • ${selectedExpense.splitMethod}` : ""}
      >
        {selectedExpense && (
          <div className="space-y-4">
            <div className="surface-subtle rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--text-muted)]">Total Amount</span>
                <span className="font-display font-bold text-xl tabular-nums">
                  {formatINR(selectedExpense.amountPaise)}
                </span>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                Paid by: {selectedExpense.payers.map((p) => `${p.user.name} (${formatINR(p.paidPaise)})`).join(", ")}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold text-[var(--text-muted)]">Split Breakdown</h3>
              {selectedExpense.splits.map((s) => (
                <div key={s.userId} className="flex items-center justify-between text-xs py-1">
                  <span>{s.user.name}</span>
                  <span className="font-semibold tabular-nums">{formatINR(s.owedPaise)}</span>
                </div>
              ))}
            </div>

            {selectedExpense.receipts.length > 0 && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[var(--text-muted)]">Attached Receipt</h3>
                {selectedExpense.receipts.map((r) => (
                  <div key={r.id} className="surface-subtle rounded-xl p-2.5 text-xs">
                    <p className="font-medium">{r.fileName}</p>
                    {r.dataUrl.startsWith("data:image") && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={r.dataUrl} alt={r.fileName} className="mt-2 max-h-40 rounded-lg object-contain" />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-[var(--border)]">
              <label className="block text-xs font-medium text-[var(--text-muted)]">Edit Title</label>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="input-field"
              />
              <label className="block text-xs font-medium text-[var(--text-muted)]">Notes</label>
              <input
                type="text"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="input-field"
              />
            </div>

            <div className="surface-subtle rounded-xl p-3 space-y-2">
              <p className="text-xs font-semibold inline-flex items-center gap-1.5 text-amber-warm">
                <Flag className="w-3.5 h-3.5" />
                Report Incorrect Expense
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Describe the discrepancy..."
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="input-field text-xs py-1.5"
                />
                <Button size="sm" variant="secondary" onClick={handleDisputeExpense}>
                  Flag
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              {selectedExpense.status !== "CANCELLED" && (
                <Button variant="danger" size="sm" onClick={handleCancelExpense}>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Cancel Expense
                </Button>
              )}
              <div className="flex gap-2 ml-auto">
                <Button variant="secondary" onClick={() => setSelectedExpense(null)}>
                  Close
                </Button>
                <Button onClick={handleSaveExpenseEdit}>Save Changes</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Invite Member Modal */}
      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Add or Invite Member"
        subtitle={`Or share group code ${group.inviteCode}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleInviteMember} className="space-y-4">
          <input
            type="email"
            required
            placeholder="friend@email.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            className="input-field"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Member</Button>
          </div>
        </form>
      </Modal>

      {/* Group Settings Modal */}
      <Modal
        open={editGroupOpen}
        onClose={() => setEditGroupOpen(false)}
        title="Group Settings"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateGroup} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Group Name</label>
            <input
              type="text"
              required
              value={groupNameEdit}
              onChange={(e) => setGroupNameEdit(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Description</label>
            <input
              type="text"
              value={groupDescEdit}
              onChange={(e) => setGroupDescEdit(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="pt-2 border-t border-[var(--border)] flex items-center justify-between">
            <Button type="button" variant="secondary" onClick={() => setConfirmCloseOpen(true)}>
              <Lock className="w-3.5 h-3.5" />
              {group.status === "CLOSED" ? "Reopen Group" : "Close Group"}
            </Button>
            <Button type="submit">Save Settings</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmCloseOpen}
        onClose={() => setConfirmCloseOpen(false)}
        onConfirm={handleToggleGroupClose}
        title={group.status === "CLOSED" ? "Reopen this group?" : "Close this group?"}
        message={
          group.status === "CLOSED"
            ? "Members will be able to add new expenses again."
            : "Historical transactions and balances remain preserved, but new expenses will be locked."
        }
        confirmLabel={group.status === "CLOSED" ? "Reopen" : "Close Group"}
      />

      <QuickAddExpenseModal
        open={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
        groups={[
          {
            id: group.id,
            name: group.name,
            type: group.type,
            members: activeMembers.map((m) => m.user),
          },
        ]}
        defaultGroupId={group.id}
        currentUserId={currentUserId}
        onSaved={() => void loadLedger()}
      />
    </div>
  );
}
