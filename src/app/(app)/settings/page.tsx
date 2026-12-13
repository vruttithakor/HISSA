"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Moon, Shield, Sun, Trash2, User } from "lucide-react";
import { Badge, Button, ConfirmDialog, SkeletonCard } from "@/components/ui/Primitives";
import { useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";
import { PRICING_PLANS } from "@/lib/constants";

export default function SettingsPage() {
  const router = useRouter();
  const { dark, setDark } = useTheme();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [upiId, setUpiId] = useState("");
  const [bio, setBio] = useState("");
  const [plan, setPlan] = useState("FREE");
  const [isDemo, setIsDemo] = useState(false);

  const [notifyExpenses, setNotifyExpenses] = useState(true);
  const [notifyRequests, setNotifyRequests] = useState(true);
  const [notifyRecurring, setNotifyRecurring] = useState(true);
  const [notifyContributions, setNotifyContributions] = useState(true);
  const [privacyShowPhone, setPrivacyShowPhone] = useState(true);
  const [privacyAllowInvites, setPrivacyAllowInvites] = useState(true);

  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const { user } = await res.json();
        setName(user.name || "");
        setEmail(user.email || "");
        setPhone(user.phone || "");
        setPlan(user.plan || "FREE");
        setIsDemo(Boolean(user.isDemo));
        if (user.profile) {
          setUpiId(user.profile.upiId || "");
          setBio(user.profile.bio || "");
          setNotifyExpenses(Boolean(user.profile.notifyExpenses));
          setNotifyRequests(Boolean(user.profile.notifyRequests));
          setNotifyRecurring(Boolean(user.profile.notifyRecurring));
          setNotifyContributions(Boolean(user.profile.notifyContributions));
          setPrivacyShowPhone(Boolean(user.profile.privacyShowPhone));
          setPrivacyAllowInvites(Boolean(user.profile.privacyAllowInvites));
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: phone || null,
          upiId: upiId || null,
          bio: bio || null,
          notifyExpenses,
          notifyRequests,
          notifyRecurring,
          notifyContributions,
          privacyShowPhone,
          privacyAllowInvites,
          darkMode: dark,
        }),
      });
      if (res.ok) {
        toast("Profile & preferences saved!", "success");
        router.refresh();
      } else {
        const j = await res.json();
        toast(j.error || "Could not save profile", "error");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    const res = await fetch("/api/auth/me", { method: "DELETE" });
    const j = await res.json();
    if (!res.ok) {
      toast(j.error || "Cannot delete account", "error");
      setDeleteOpen(false);
      return;
    }
    toast("Account deleted", "info");
    router.push("/");
  };

  if (loading) return <SkeletonCard />;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold">Profile &amp; Settings</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Manage your personal details, UPI handle, notifications, privacy, theme, and data export.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="surface-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base inline-flex items-center gap-2">
              <User className="w-4 h-4 text-[var(--primary)]" />
              Profile Information
            </h2>
            <Badge variant="green">{plan.replace("_", " ")}</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Email</label>
              <input type="email" disabled value={email} className="input-field opacity-70" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Phone</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">UPI ID (for settlements)</label>
              <input
                type="text"
                placeholder="yourname@okhdfcbank"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Short Bio</label>
            <input type="text" value={bio} onChange={(e) => setBio(e.target.value)} className="input-field" />
          </div>
        </div>

        {/* Appearance, Notifications, Privacy */}
        <div className="surface-card p-6 space-y-4">
          <h2 className="font-display font-bold text-base inline-flex items-center gap-2">
            <Shield className="w-4 h-4 text-[var(--primary)]" />
            Theme, Notifications &amp; Privacy
          </h2>

          <div className="flex items-center justify-between py-2 border-b border-[var(--border)]">
            <div>
              <p className="text-sm font-medium">Appearance Theme</p>
              <p className="text-xs text-[var(--text-muted)]">Switch between warm cream light and deep forest dark.</p>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => setDark(!dark)}>
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              {dark ? "Light Mode" : "Dark Mode"}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { label: "New group expense alerts", checked: notifyExpenses, set: setNotifyExpenses },
              { label: "Payment request notifications", checked: notifyRequests, set: setNotifyRequests },
              { label: "Recurring bill due reminders", checked: notifyRecurring, set: setNotifyRecurring },
              { label: "Contribution deadline alerts", checked: notifyContributions, set: setNotifyContributions },
              { label: "Show phone number to group members", checked: privacyShowPhone, set: setPrivacyShowPhone },
              { label: "Allow group invite links & requests", checked: privacyAllowInvites, set: setPrivacyAllowInvites },
            ].map((pref) => (
              <label
                key={pref.label}
                className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--border)] cursor-pointer"
              >
                <span>{pref.label}</span>
                <input
                  type="checkbox"
                  checked={pref.checked}
                  onChange={(e) => pref.set(e.target.checked)}
                  className="w-4 h-4 accent-[#1F5E43]"
                />
              </label>
            ))}
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Preferences"}
            </Button>
          </div>
        </div>
      </form>

      {/* Plans Preview */}
      <div className="surface-card p-6 space-y-3">
        <h2 className="font-display font-bold text-base">Plans Overview (Proposed Pricing)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PRICING_PLANS.map((p) => (
            <div
              key={p.id}
              className={`surface-subtle rounded-xl p-4 space-y-1.5 ${
                p.id === plan ? "ring-2 ring-[var(--primary)]" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{p.name}</span>
                {p.id === plan && <Badge variant="green">Current</Badge>}
              </div>
              <p className="font-display font-bold text-lg">{p.priceMonthly}</p>
              <p className="text-[11px] text-[var(--text-muted)]">{p.tagline}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Data Export & Account Deletion */}
      <div className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display font-bold text-base">Data Portability &amp; Account</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Download all your shared expenses anytime, or permanently delete your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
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
            Export JSON
          </a>
          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={isDemo}
            onClick={() => setDeleteOpen(true)}
            title={isDemo ? "Demo accounts are protected" : "Delete account"}
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete Account
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Delete your HISSA account?"
        message="This permanently anonymizes your profile and signs you out. Group historical ledgers remain intact for other members."
        confirmLabel="Yes, Delete Account"
        danger
      />
    </div>
  );
}
