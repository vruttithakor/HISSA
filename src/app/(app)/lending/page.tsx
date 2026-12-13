"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, HandCoins, Plus } from "lucide-react";
import { Avatar, Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { formatINR, toPaise } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";

interface LoanRow {
  id: string;
  lenderId: string;
  borrowerId: string;
  amountPaise: number;
  repaidPaise: number;
  outstandingPaise: number;
  reason: string;
  loanDate: string;
  dueDate: string | null;
  status: string;
  lenderConfirmed: boolean;
  borrowerConfirmed: boolean;
  lender: { id: string; name: string; avatarColor: string };
  borrower: { id: string; name: string; avatarColor: string };
  repayments: { id: string; amountPaise: number; paymentMethod: string; note: string | null; paidAt: string }[];
}

export default function LendingPage() {
  const { toast } = useToast();
  const [loans, setLoans] = useState<LoanRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [friends, setFriends] = useState<{ id: string; name: string; email: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [direction, setDirection] = useState<"LENT" | "BORROWED">("LENT");
  const [counterpartyUserId, setCounterpartyUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [repayLoan, setRepayLoan] = useState<LoanRow | null>(null);
  const [repayAmount, setRepayAmount] = useState("");
  const [repayMethod, setRepayMethod] = useState("UPI");
  const [repayNote, setRepayNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, loansRes, usrRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/loans"),
        fetch("/api/users/search"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
      }
      if (loansRes.ok) {
        const l = await loansRes.json();
        setLoans(l.loans || []);
      }
      if (usrRes.ok) {
        const u = await usrRes.json();
        setFriends(u.users || []);
        if (u.users?.[0] && !counterpartyUserId) setCounterpartyUserId(u.users[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [counterpartyUserId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/loans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          direction,
          counterpartyUserId,
          amountPaise: toPaise(amount),
          reason,
          dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not log loan", "error");
        return;
      }
      toast("Personal loan recorded!", "success");
      setNewOpen(false);
      setAmount("");
      setReason("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const confirmLoan = async (id: string) => {
    const res = await fetch(`/api/loans/${id}/repay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CONFIRM_LOAN" }),
    });
    if (res.ok) {
      toast("Loan confirmed!", "success");
      void loadData();
    }
  };

  const submitRepayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repayLoan) return;
    try {
      const res = await fetch(`/api/loans/${repayLoan.id}/repay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REPAY",
          amountPaise: toPaise(repayAmount),
          paymentMethod: repayMethod,
          note: repayNote || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not record repayment", "error");
        return;
      }
      toast("Repayment recorded!", "success");
      setRepayLoan(null);
      setRepayAmount("");
      setRepayNote("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const totalLent = loans
    .filter((l) => l.lenderId === currentUserId)
    .reduce((s, l) => s + l.outstandingPaise, 0);
  const totalBorrowed = loans
    .filter((l) => l.borrowerId === currentUserId)
    .reduce((s, l) => s + l.outstandingPaise, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Personal Lending &amp; Borrowing</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Direct friend-to-friend IOUs kept separate from shared group expenses.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="w-4 h-4" />
          Log Loan / Borrow
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Outstanding Owed to You</p>
          <p className="font-display text-2xl font-bold text-[var(--primary)] tabular-nums mt-1">
            {formatINR(totalLent)}
          </p>
        </div>
        <div className="surface-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Outstanding You Borrowed</p>
          <p className="font-display text-2xl font-bold text-amber-warm tabular-nums mt-1">
            {formatINR(totalBorrowed)}
          </p>
        </div>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : loans.length === 0 ? (
        <EmptyState
          icon={<HandCoins className="w-6 h-6" />}
          title="No personal loans logged"
          description="Track direct money lent to or borrowed from friends with partial repayment history."
          action={<Button onClick={() => setNewOpen(true)}>Log First Entry</Button>}
        />
      ) : (
        <div className="space-y-3">
          {loans.map((loan) => {
            const iAmLender = loan.lenderId === currentUserId;
            const other = iAmLender ? loan.borrower : loan.lender;
            const needsMyConfirm =
              (iAmLender && !loan.lenderConfirmed) || (!iAmLender && !loan.borrowerConfirmed);
            return (
              <div key={loan.id} className="surface-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={other.name} color={other.avatarColor} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display font-bold text-base">
                          {iAmLender ? `Lent to ${other.name}` : `Borrowed from ${other.name}`}
                        </span>
                        <Badge
                          variant={
                            loan.status === "REPAID"
                              ? "green"
                              : loan.status === "PARTIALLY_REPAID"
                              ? "blue"
                              : "amber"
                          }
                        >
                          {loan.status.replace(/_/g, " ")}
                        </Badge>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {loan.reason} • {new Date(loan.loanDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="font-display text-lg font-bold tabular-nums">
                      Outstanding: {formatINR(loan.outstandingPaise)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      Original {formatINR(loan.amountPaise)} • Repaid {formatINR(loan.repaidPaise)}
                    </p>
                  </div>
                </div>

                {loan.repayments.length > 0 && (
                  <div className="surface-subtle rounded-xl p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-[var(--text-muted)]">Repayment History</p>
                    {loan.repayments.map((r) => (
                      <div key={r.id} className="flex justify-between text-xs">
                        <span>
                          {new Date(r.paidAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} via{" "}
                          {r.paymentMethod}
                          {r.note ? ` — ${r.note}` : ""}
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--primary)]">
                          {formatINR(r.amountPaise)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2">
                  {needsMyConfirm && (
                    <Button size="sm" variant="secondary" onClick={() => confirmLoan(loan.id)}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Loan Details
                    </Button>
                  )}
                  {loan.outstandingPaise > 0 && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setRepayLoan(loan);
                        setRepayAmount((loan.outstandingPaise / 100).toString());
                      }}
                    >
                      Record Partial / Full Repayment
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Log Personal Loan"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setDirection("LENT")}
              className={`py-2.5 rounded-xl text-xs font-semibold border ${
                direction === "LENT"
                  ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--text-muted)]"
              }`}
            >
              I Lent Money
            </button>
            <button
              type="button"
              onClick={() => setDirection("BORROWED")}
              className={`py-2.5 rounded-xl text-xs font-semibold border ${
                direction === "BORROWED"
                  ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--text-muted)]"
              }`}
            >
              I Borrowed Money
            </button>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Friend</label>
            <select
              value={counterpartyUserId}
              onChange={(e) => setCounterpartyUserId(e.target.value)}
              className="input-field"
              required
            >
              {friends.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="input-field font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Reason</label>
            <input
              type="text"
              required
              placeholder="e.g. Flight ticket advance"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Due Date (Optional)</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input-field" />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Loan</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(repayLoan)}
        onClose={() => setRepayLoan(null)}
        title="Record Loan Repayment"
        maxWidth="max-w-md"
      >
        {repayLoan && (
          <form onSubmit={submitRepayment} className="space-y-4">
            <p className="text-xs text-[var(--text-muted)]">
              Remaining balance: {formatINR(repayLoan.outstandingPaise)}
            </p>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Repayment Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                value={repayAmount}
                onChange={(e) => setRepayAmount(e.target.value)}
                className="input-field font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Payment Method</label>
              <select
                value={repayMethod}
                onChange={(e) => setRepayMethod(e.target.value)}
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
              <label className="block text-xs text-[var(--text-muted)] mb-1">Note</label>
              <input
                type="text"
                placeholder="e.g. Second installment"
                value={repayNote}
                onChange={(e) => setRepayNote(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setRepayLoan(null)}>
                Cancel
              </Button>
              <Button type="submit">Record Repayment</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
