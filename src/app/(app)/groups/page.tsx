"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, KeyRound, Plane, Plus, Users } from "lucide-react";
import { Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { GROUP_TYPES } from "@/lib/constants";
import { formatINR, toPaise } from "@/lib/money";
import { useToast } from "@/components/ToastProvider";

interface GroupCardItem {
  id: string;
  name: string;
  type: string;
  status: string;
  memberCount: number;
  totalSpentPaise: number;
  myBalancePaise: number;
  tripDestination?: string | null;
  inviteCode: string;
}

function GroupsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [groups, setGroups] = useState<GroupCardItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(searchParams.get("new") === "1");
  const [joinOpen, setJoinOpen] = useState(false);

  // Create form
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<(typeof GROUP_TYPES)[number]["value"]>("FRIENDS");
  const [tripDestination, setTripDestination] = useState("");
  const [tripBudget, setTripBudget] = useState("");
  const [memberEmailsText, setMemberEmailsText] = useState("");
  const [saving, setSaving] = useState(false);

  // Join form
  const [inviteCode, setInviteCode] = useState("");

  const loadGroups = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/groups");
      if (res.ok) {
        const json = await res.json();
        setGroups(json.groups || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const emails = memberEmailsText
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || undefined,
          type,
          tripDestination: type === "TRAVEL" && tripDestination ? tripDestination : undefined,
          tripBudgetPaise: type === "TRAVEL" && tripBudget ? toPaise(tripBudget) : undefined,
          memberEmails: emails.length > 0 ? emails : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not create group", "error");
        setSaving(false);
        return;
      }
      toast(`Created "${json.group.name}"!`, "success");
      setCreateOpen(false);
      setName("");
      setDescription("");
      setMemberEmailsText("");
      router.push(`/groups/${json.group.id}`);
    } catch (err) {
      toast(err instanceof Error ? err.message : "Failed to create group", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inviteCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not join group", "error");
        setSaving(false);
        return;
      }
      toast(json.message || "Joined group!", "success");
      setJoinOpen(false);
      setInviteCode("");
      router.push(`/groups/${json.group.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Your Groups</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Shared rooms, hostel squads, trips, and households.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setJoinOpen(true)}>
            <KeyRound className="w-4 h-4" />
            Join with Code
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Group
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title="No groups yet"
          description="Create a group for your roommates, hostel friends, or upcoming trip — or join using an invite code."
          action={<Button onClick={() => setCreateOpen(true)}>Create Group</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {groups.map((g) => (
            <Link
              key={g.id}
              href={`/groups/${g.id}`}
              className="surface-card p-5 hover:border-[var(--primary)] transition-colors flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={g.type === "TRAVEL" ? "blue" : "green"}>
                    {g.type === "TRAVEL" && <Plane className="w-3 h-3" />}
                    {g.type}
                  </Badge>
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">{g.inviteCode}</span>
                </div>
                <h2 className="font-display font-bold text-lg leading-snug">{g.name}</h2>
                {g.tripDestination && (
                  <p className="text-xs text-[var(--primary)] font-medium">Destination: {g.tripDestination}</p>
                )}
                <p className="text-xs text-[var(--text-muted)]">
                  {g.memberCount} members • Total spent {formatINR(g.totalSpentPaise)}
                </p>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between text-xs">
                <span
                  className={`font-semibold tabular-nums ${
                    g.myBalancePaise > 0
                      ? "text-[var(--primary)]"
                      : g.myBalancePaise < 0
                      ? "text-amber-warm"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {g.myBalancePaise === 0
                    ? "You're all settled!"
                    : g.myBalancePaise > 0
                    ? `Others owe you ${formatINR(g.myBalancePaise)}`
                    : `You owe ${formatINR(Math.abs(g.myBalancePaise))}`}
                </span>
                <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Create Group Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create a New Group"
        subtitle="Set up shared expenses for roommates, hostels, trips, or offices."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Group Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Manali Winter Trip or Room 202"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Group Type</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as typeof type)}
              className="input-field"
            >
              {GROUP_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label} — {t.description}
                </option>
              ))}
            </select>
          </div>
          {type === "TRAVEL" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Destination</label>
                <input
                  type="text"
                  placeholder="e.g. Manali, Himachal"
                  value={tripDestination}
                  onChange={(e) => setTripDestination(e.target.value)}
                  className="input-field"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Estimated Budget (₹)</label>
                <input
                  type="number"
                  min="0"
                  placeholder="25000"
                  value={tripBudget}
                  onChange={(e) => setTripBudget(e.target.value)}
                  className="input-field"
                />
              </div>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Description</label>
            <input
              type="text"
              placeholder="Optional description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
              Add Existing Users by Email (comma-separated, optional)
            </label>
            <input
              type="text"
              placeholder="rahul@hissa.app, jay@hissa.app"
              value={memberEmailsText}
              onChange={(e) => setMemberEmailsText(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Creating..." : "Create Group"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Group Modal */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join Group via Invite Code"
        subtitle="Try demo code HSA-304FLT or HSA-GOA26, or enter a friend's code."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <input
            type="text"
            required
            placeholder="e.g. HSA-304FLT"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            className="input-field font-mono uppercase tracking-wider"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setJoinOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Joining..." : "Join Group"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function GroupsPage() {
  return (
    <Suspense fallback={<SkeletonCard />}>
      <GroupsContent />
    </Suspense>
  );
}
