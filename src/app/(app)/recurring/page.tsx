"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CalendarClock, Pause, Play, Plus, Trash2, Zap } from "lucide-react";
import { Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { formatINR, toPaise } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";

interface RecurringRow {
  id: string;
  title: string;
  amountPaise: number;
  category: string;
  paymentMethod: string;
  frequency: string;
  nextDueDate: string;
  isActive: boolean;
  group: { id: string; name: string };
  paidBy: { id: string; name: string };
}

export default function RecurringPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<RecurringRow[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string; members: { id: string; name: string }[] }[]>([]);
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [groupId, setGroupId] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Rent & Utilities");
  const [frequency, setFrequency] = useState("MONTHLY");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [nextDueDate, setNextDueDate] = useState(() => new Date().toISOString().slice(0, 10));

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [recRes, gRes] = await Promise.all([fetch("/api/recurring"), fetch("/api/groups")]);
      if (recRes.ok) {
        const r = await recRes.json();
        setItems(r.recurring || []);
      }
      if (gRes.ok) {
        const g = await gRes.json();
        const detailed = await Promise.all(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (g.groups || []).map(async (grp: any) => {
            const res = await fetch(`/api/groups/${grp.id}`);
            if (!res.ok) return { id: grp.id, name: grp.name, members: [] };
            const led = await res.json();
            return {
              id: grp.id,
              name: grp.name,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: (led.group?.members || []).filter((m: any) => m.isActive).map((m: any) => m.user),
            };
          })
        );
        setGroups(detailed);
        if (detailed[0] && !groupId) setGroupId(detailed[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const grp = groups.find((g) => g.id === groupId);
    if (!grp || grp.members.length === 0) {
      toast("Select a group with active members", "error");
      return;
    }
    try {
      const res = await fetch("/api/recurring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          title,
          amountPaise: toPaise(amount),
          category,
          paymentMethod,
          splitMethod: "EQUAL",
          frequency,
          nextDueDate: new Date(`${nextDueDate}T12:00:00`).toISOString(),
          paidById: grp.members[0].id,
          participantIds: grp.members.map((m) => m.id),
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        toast(j.error || "Could not create recurring expense", "error");
        return;
      }
      toast("Recurring bill scheduled!", "success");
      setNewOpen(false);
      setTitle("");
      setAmount("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid input", "error");
    }
  };

  const generateNow = async (id: string) => {
    const res = await fetch(`/api/recurring/${id}`, { method: "POST" });
    if (res.ok) {
      toast("Expense generated and added to group ledger! Next due date advanced.", "success");
      void loadData();
    } else {
      toast("Could not generate expense", "error");
    }
  };

  const toggleActive = async (id: string, current: boolean) => {
    const res = await fetch(`/api/recurring/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !current }),
    });
    if (res.ok) {
      toast(!current ? "Recurring schedule resumed" : "Recurring schedule paused", "info");
      void loadData();
    }
  };

  const deleteRec = async (id: string) => {
    const res = await fetch(`/api/recurring/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Recurring bill deleted", "info");
      void loadData();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Recurring Expenses</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Automate rent, Wi-Fi, electricity, water, groceries, and shared subscriptions.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="w-4 h-4" />
          Schedule Recurring Bill
        </Button>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="w-6 h-6" />}
          title="No recurring bills scheduled"
          description="Add monthly rent, broadband, or shared OTT plans so nobody forgets due dates."
          action={<Button onClick={() => setNewOpen(true)}>Schedule First Bill</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((rec) => (
            <div key={rec.id} className="surface-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant={rec.isActive ? "green" : "neutral"}>{rec.frequency}</Badge>
                    <span className="text-xs text-[var(--text-muted)]">{rec.group.name}</span>
                  </div>
                  <h2 className="font-display font-bold text-lg mt-1">{rec.title}</h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Paid by {rec.paidBy.name} • Next due{" "}
                    {new Date(rec.nextDueDate).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                  </p>
                </div>
                <span className="font-display text-xl font-bold tabular-nums">{formatINR(rec.amountPaise)}</span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border)]">
                <Button size="sm" onClick={() => generateNow(rec.id)}>
                  <Zap className="w-3.5 h-3.5" />
                  Log Now
                </Button>
                <Button size="sm" variant="secondary" onClick={() => toggleActive(rec.id, rec.isActive)}>
                  {rec.isActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {rec.isActive ? "Pause" : "Resume"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => deleteRec(rec.id)} className="text-red-600 ml-auto">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Schedule Recurring Expense" maxWidth="max-w-md">
        <form onSubmit={handleCreate} className="space-y-4">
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
            <label className="block text-xs text-[var(--text-muted)] mb-1">Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Monthly Electricity Bill"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-field tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Frequency</label>
              <select value={frequency} onChange={(e) => setFrequency(e.target.value)} className="input-field">
                <option value="WEEKLY">Weekly</option>
                <option value="MONTHLY">Monthly</option>
                <option value="QUARTERLY">Quarterly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field">
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Next Due Date</label>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Payment Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-field">
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.value} value={pm.value}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Schedule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
