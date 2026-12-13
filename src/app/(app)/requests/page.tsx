"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeftRight, CheckCircle2, Flag, Plus, ShieldAlert, XCircle } from "lucide-react";
import { Avatar, Badge, Button, EmptyState, Modal, SkeletonCard } from "@/components/ui/Primitives";
import { formatINR, toPaise } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/constants";
import { useToast } from "@/components/ToastProvider";

interface RequestRow {
  id: string;
  amountPaise: number;
  reason: string;
  dueDate: string | null;
  status: string;
  reportedMethod: string | null;
  reportedReference: string | null;
  attachmentName: string | null;
  attachmentNote: string | null;
  fromUser: { id: string; name: string; avatarColor: string };
  toUser: { id: string; name: string; avatarColor: string };
  group: { id: string; name: string } | null;
}

function RequestsContent() {
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [friends, setFriends] = useState<{ id: string; name: string; email: string }[]>([]);
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [newOpen, setNewOpen] = useState(searchParams.get("new") === "1");
  const [fromUserId, setFromUserId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [dueDate, setDueDate] = useState("");

  // Report payment modal
  const [reportTarget, setReportTarget] = useState<RequestRow | null>(null);
  const [reportedMethod, setReportedMethod] = useState("UPI");
  const [reportedRef, setReportedRef] = useState("");
  const [attachmentName, setAttachmentName] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, reqRes, usrRes, grpRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/requests"),
        fetch("/api/users/search"),
        fetch("/api/groups"),
      ]);
      if (meRes.ok) {
        const me = await meRes.json();
        setCurrentUserId(me.user.id);
      }
      if (reqRes.ok) {
        const r = await reqRes.json();
        setRequests(r.requests || []);
      }
      if (usrRes.ok) {
        const u = await usrRes.json();
        setFriends(u.users || []);
        if (u.users?.[0] && !fromUserId) setFromUserId(u.users[0].id);
      }
      if (grpRes.ok) {
        const g = await grpRes.json();
        setGroups(g.groups || []);
      }
    } finally {
      setLoading(false);
    }
  }, [fromUserId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const createRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fromUserId,
          groupId: groupId || null,
          amountPaise: toPaise(amount),
          reason,
          dueDate: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast(json.error || "Could not send request", "error");
        return;
      }
      toast("Payment request sent!", "success");
      setNewOpen(false);
      setAmount("");
      setReason("");
      void loadData();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Invalid amount", "error");
    }
  };

  const triggerAction = async (id: string, action: string, extra?: Record<string, string>) => {
    const res = await fetch(`/api/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast(json.error || "Action failed", "error");
      return;
    }
    toast(`Request updated (${json.request.status.replace("_", " ")})`, "success");
    setReportTarget(null);
    setReportedRef("");
    setAttachmentName("");
    void loadData();
  };

  const statusBadge = (status: string) => {
    if (status === "CONFIRMED") return <Badge variant="green">Confirmed</Badge>;
    if (status === "PAYMENT_REPORTED") return <Badge variant="amber">Payment Reported (Unverified)</Badge>;
    if (status === "DISPUTED") return <Badge variant="red">Disputed</Badge>;
    if (status === "REJECTED" || status === "CANCELLED") return <Badge variant="neutral">{status}</Badge>;
    if (status === "ACCEPTED") return <Badge variant="blue">Accepted</Badge>;
    return <Badge variant="neutral">Pending</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold">Payment Requests</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Polite payment nudges with dual verification — screenshots alone never auto-confirm balances.
          </p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus className="w-4 h-4" />
          Request Money
        </Button>
      </div>

      {loading ? (
        <SkeletonCard />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight className="w-6 h-6" />}
          title="No payment requests yet"
          description="Send a friendly payment request to a friend or group member with an optional due date."
          action={<Button onClick={() => setNewOpen(true)}>Send First Request</Button>}
        />
      ) : (
        <div className="space-y-3">
          {requests.map((pr) => {
            const iAmPayer = pr.fromUser.id === currentUserId;
            const iAmRequester = pr.toUser.id === currentUserId;
            return (
              <div key={pr.id} className="surface-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={iAmPayer ? pr.toUser.name : pr.fromUser.name}
                      color={iAmPayer ? pr.toUser.avatarColor : pr.fromUser.avatarColor}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display font-bold text-base">{pr.reason}</h3>
                        {statusBadge(pr.status)}
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {iAmPayer
                          ? `${pr.toUser.name} requested from you`
                          : `You requested from ${pr.fromUser.name}`}
                        {pr.group ? ` • ${pr.group.name}` : ""}
                        {pr.dueDate
                          ? ` • Due ${new Date(pr.dueDate).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="font-display text-xl font-bold tabular-nums">{formatINR(pr.amountPaise)}</p>
                  </div>
                </div>

                {pr.status === "PAYMENT_REPORTED" && (
                  <div className="surface-subtle rounded-xl p-3 text-xs flex items-start gap-2 text-amber-900 dark:text-amber-200">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-warm" />
                    <div>
                      <p className="font-semibold">
                        Reported via {pr.reportedMethod || "UPI"}
                        {pr.reportedReference ? ` (${pr.reportedReference})` : ""}
                      </p>
                      <p className="text-[11px] opacity-80">
                        {pr.attachmentName ? `Attachment: ${pr.attachmentName} — ` : ""}
                        Screenshots and UTR notes are unverified until the receiver confirms actual receipt.
                      </p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {iAmPayer && pr.status === "PENDING" && (
                    <>
                      <Button size="sm" variant="secondary" onClick={() => triggerAction(pr.id, "ACCEPT")}>
                        Accept
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => triggerAction(pr.id, "REJECT")}>
                        Reject
                      </Button>
                    </>
                  )}
                  {iAmPayer && ["PENDING", "ACCEPTED", "DISPUTED"].includes(pr.status) && (
                    <Button size="sm" onClick={() => setReportTarget(pr)}>
                      Mark Payment Made
                    </Button>
                  )}
                  {iAmRequester && ["PAYMENT_REPORTED", "PENDING", "ACCEPTED"].includes(pr.status) && (
                    <Button size="sm" onClick={() => triggerAction(pr.id, "CONFIRM")}>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Receipt
                    </Button>
                  )}
                  {!["CONFIRMED", "CANCELLED", "REJECTED"].includes(pr.status) && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => triggerAction(pr.id, "DISPUTE", { note: "Amount or payment mismatch" })}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Dispute
                    </Button>
                  )}
                  {iAmRequester && !["CONFIRMED", "CANCELLED"].includes(pr.status) && (
                    <Button size="sm" variant="ghost" onClick={() => triggerAction(pr.id, "CANCEL")}>
                      <XCircle className="w-3.5 h-3.5" />
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Request Modal */}
      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Request Money"
        subtitle="Send a clear request with optional group link & due date."
        maxWidth="max-w-md"
      >
        <form onSubmit={createRequest} className="space-y-4">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Request From</label>
            <select
              value={fromUserId}
              onChange={(e) => setFromUserId(e.target.value)}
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
              placeholder="500"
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
              placeholder="e.g. Share of electricity bill"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Group (Optional)</label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="input-field"
              >
                <option value="">Personal / Direct</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Request</Button>
          </div>
        </form>
      </Modal>

      {/* Report Payment Modal */}
      <Modal
        open={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        title="Mark Payment as Made"
        subtitle="Your friend will verify receipt before finalizing."
        maxWidth="max-w-md"
      >
        {reportTarget && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-muted)]">
              Reporting {formatINR(reportTarget.amountPaise)} paid to {reportTarget.toUser.name}.
            </p>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Method</label>
              <select
                value={reportedMethod}
                onChange={(e) => setReportedMethod(e.target.value)}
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
              <label className="block text-xs text-[var(--text-muted)] mb-1">UTR / Transaction Reference</label>
              <input
                type="text"
                placeholder="e.g. UTR 4192837461"
                value={reportedRef}
                onChange={(e) => setReportedRef(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">
                Screenshot Filename / Note (Optional, unverified)
              </label>
              <input
                type="text"
                placeholder="e.g. gpay-screenshot.png"
                value={attachmentName}
                onChange={(e) => setAttachmentName(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setReportTarget(null)}>
                Cancel
              </Button>
              <Button
                onClick={() =>
                  triggerAction(reportTarget.id, "REPORT_PAYMENT", {
                    reportedMethod,
                    reportedReference: reportedRef,
                    attachmentName,
                  })
                }
              >
                Report Payment
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function RequestsPage() {
  return (
    <Suspense fallback={<SkeletonCard />}>
      <RequestsContent />
    </Suspense>
  );
}
