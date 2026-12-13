"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Calendar, MapPin, Plane, Plus, Printer } from "lucide-react";
import { Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { formatINR, toPaise } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";

interface TripLedger {
  group: {
    id: string;
    name: string;
    tripDestination: string | null;
    tripStartDate: string | null;
    tripEndDate: string | null;
    tripBudgetPaise: number | null;
    members: { userId: string; isActive: boolean; user: { id: string; name: string } }[];
    expenses: { id: string; title: string; amountPaise: number; category: string; status: string }[];
  };
  totalSpentPaise: number;
  suggestions: { fromUser: { name: string }; toUser: { name: string }; amountPaise: number }[];
}

export default function TravelPage() {
  const { toast } = useToast();
  const [trips, setTrips] = useState<TripLedger[]>([]);
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(false);
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [budget, setBudget] = useState("");

  const loadTrips = useCallback(async () => {
    setLoading(true);
    try {
      const gRes = await fetch("/api/groups");
      if (!gRes.ok) return;
      const gJson = await gRes.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const travelGroups = (gJson.groups || []).filter((g: any) => g.type === "TRAVEL");
      const ledgers = await Promise.all(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        travelGroups.map(async (tg: any) => {
          const r = await fetch(`/api/groups/${tg.id}`);
          return r.ok ? r.json() : null;
        })
      );
      setTrips(ledgers.filter(Boolean));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const createTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          type: "TRAVEL",
          tripDestination: destination,
          tripStartDate: startDate ? new Date(`${startDate}T00:00:00`).toISOString() : undefined,
          tripEndDate: endDate ? new Date(`${endDate}T23:59:59`).toISOString() : undefined,
          tripBudgetPaise: budget ? toPaise(budget) : undefined,
        }),
      });
      if (!res.ok) {
        const j = await res.json();
        toast(j.error || "Failed to create trip", "error");
        return;
      }
      toast("Trip group created!", "success");
      setNewOpen(false);
      setName("");
      setDestination("");
      setBudget("");
      void loadTrips();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid input", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Travel &amp; Trip Management</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Track stays, transport, food, activities, budgets, multi-currency bills, and final trip settlements.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="w-4 h-4" />
          New Trip
        </Button>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : trips.length === 0 ? (
        <EmptyState
          icon={<Plane className="w-6 h-6" />}
          title="No trips yet"
          description="Plan a weekend getaway or group vacation with dedicated budgets and final settlement reports."
          action={<Button onClick={() => setNewOpen(true)}>Plan a Trip</Button>}
        />
      ) : (
        <div className="space-y-6">
          {trips.map((trip) => {
            const budgetPaise = trip.group.tripBudgetPaise || 0;
            const pct = budgetPaise > 0 ? Math.min(100, Math.round((trip.totalSpentPaise / budgetPaise) * 100)) : 0;

            const catSummary = new Map<string, number>();
            for (const exp of trip.group.expenses) {
              if (exp.status !== "ACTIVE") continue;
              catSummary.set(exp.category, (catSummary.get(exp.category) ?? 0) + exp.amountPaise);
            }

            return (
              <div key={trip.group.id} className="surface-card p-6 space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue">
                        <Plane className="w-3 h-3" /> TRIP
                      </Badge>
                      {trip.group.tripDestination && (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                          <MapPin className="w-3.5 h-3.5" /> {trip.group.tripDestination}
                        </span>
                      )}
                      {trip.group.tripStartDate && (
                        <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
                          <Calendar className="w-3.5 h-3.5" />
                          {new Date(trip.group.tripStartDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          {trip.group.tripEndDate
                            ? ` – ${new Date(trip.group.tripEndDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                            : ""}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-xl font-bold">{trip.group.name}</h2>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => window.print()}>
                      <Printer className="w-4 h-4" />
                      Print Report
                    </Button>
                    <Link
                      href={`/groups/${trip.group.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[var(--primary)] text-white"
                    >
                      Open Trip Ledger
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Budget vs Spent */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Total Trip Cost</p>
                    <p className="font-display text-xl font-bold tabular-nums">{formatINR(trip.totalSpentPaise)}</p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Per Person Avg</p>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {formatINR(
                        Math.round(
                          trip.totalSpentPaise /
                            Math.max(1, trip.group.members.filter((m) => m.isActive).length)
                        )
                      )}
                    </p>
                  </div>
                  <div className="surface-subtle rounded-xl p-3.5">
                    <p className="text-[11px] text-[var(--text-muted)]">Estimated Budget</p>
                    <p className="font-display text-xl font-bold tabular-nums">
                      {budgetPaise > 0 ? formatINR(budgetPaise) : "Not set"}
                    </p>
                  </div>
                </div>

                {budgetPaise > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs text-[var(--text-muted)]">
                      <span>Budget utilized ({pct}%)</span>
                      <span>
                        {formatINR(trip.totalSpentPaise)} / {formatINR(budgetPaise)}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${pct > 95 ? "bg-amber-warm" : "bg-[var(--primary)]"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Trip Category Breakdown
                    </h3>
                    <div className="surface-subtle rounded-xl p-3 space-y-1.5 text-xs">
                      {Array.from(catSummary.entries()).map(([cat, amt]) => (
                        <div key={cat} className="flex justify-between">
                          <span>{cat}</span>
                          <span className="font-semibold tabular-nums">{formatINR(amt)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Final Trip Settlement Report
                    </h3>
                    <div className="surface-subtle rounded-xl p-3 space-y-1.5 text-xs">
                      {trip.suggestions.length === 0 ? (
                        <p className="text-[var(--primary)] font-medium">Trip is fully settled!</p>
                      ) : (
                        trip.suggestions.map((s, i) => (
                          <div key={i} className="flex justify-between">
                            <span>
                              {s.fromUser?.name} pays {s.toUser?.name}
                            </span>
                            <span className="font-bold tabular-nums">{formatINR(s.amountPaise)}</span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Create a Trip Group" maxWidth="max-w-md">
        <form onSubmit={createTrip} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Trip Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Pondicherry Long Weekend"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Destination</label>
            <input
              type="text"
              required
              placeholder="e.g. White Town, Pondicherry"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Estimated Budget (₹)</label>
            <input
              type="number"
              placeholder="30000"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Trip</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
