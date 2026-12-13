"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Send, ShieldCheck, Sparkles, Wallet } from "lucide-react";
import { Badge, Button, SkeletonCard } from "@/components/ui/Primitives";
import { formatINR } from "@/lib/money";

interface AssistantMessage {
  role: "user" | "assistant";
  text: string;
  provider?: string;
}

const SAMPLE_QUESTIONS = [
  "How much did we spend this month?",
  "Who owes me money?",
  "Which category has the highest expenses?",
  "How much did we spend on food?",
  "Show our pending settlements.",
];

export default function AssistantPage() {
  const [groupId, setGroupId] = useState<string>("");
  const [groups, setGroups] = useState<{ id: string; name: string }[]>([]);
  const [totals, setTotals] = useState<{
    groupSpendingThisMonthPaise: number;
    totalOwedToMePaise: number;
    totalIOwePaise: number;
    pendingSettlementsTotalPaise: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: "assistant",
      text: "Hello! I'm your HISSA AI Expense Assistant. Ask me anything about your group spending, who owes whom, food/travel totals, or pending settlements. I read directly from your verified database ledger and never modify records.",
    },
  ]);

  const loadSnapshot = useCallback(async (selectedGroupId: string) => {
    try {
      const qs = selectedGroupId
        ? `?skipAi=1&groupId=${encodeURIComponent(selectedGroupId)}`
        : "?skipAi=1";
      const res = await fetch(`/api/ai/insights${qs}`);
      if (res.ok) {
        const { snapshot } = await res.json();
        setTotals(snapshot.totals);
        if (!selectedGroupId) {
          setGroups(snapshot.groups.map((g: { id: string; name: string }) => ({ id: g.id, name: g.name })));
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSnapshot(groupId);
  }, [groupId, loadSnapshot]);

  const sendQuestion = async (promptText?: string) => {
    const query = (promptText ?? question).trim();
    if (!query || asking) return;
    setErrorMsg(null);
    const nextHistory = [...messages, { role: "user" as const, text: query }];
    setMessages(nextHistory);
    if (!promptText) setQuestion("");
    setAsking(true);

    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: query,
          groupId: groupId || null,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || "Assistant request failed");
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: json.error || "Sorry, I could not answer right now. Please try again." },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: json.answer, provider: json.provider },
      ]);
    } catch {
      setErrorMsg("Network error contacting HISSA AI Assistant.");
    } finally {
      setAsking(false);
    }
  };

  if (loading) return <SkeletonCard />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold inline-flex items-center gap-2">
            <Bot className="w-6 h-6 text-[var(--primary)]" />
            AI Expense Assistant
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Ask natural-language questions grounded in your live, authorized HISSA group ledger.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Scope assistant to group"
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="input-field sm:w-56 text-xs"
          >
            <option value="">All My Groups</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <Link
            href="/insights"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--bg-subtle)] shrink-0"
          >
            AI Dashboard
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chat Panel */}
        <div className="lg:col-span-8 surface-card p-5 flex flex-col h-[580px]">
          <div className="pb-3 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Badge variant="green">
                <ShieldCheck className="w-3 h-3" /> Read-only Ledger Guard
              </Badge>
              <Badge variant="blue">
                <Sparkles className="w-3 h-3" /> Gemini AI + Deterministic Fallback
              </Badge>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              {groupId ? "Scoped to selected group" : `Across ${groups.length} active groups`}
            </span>
          </div>

          {errorMsg && (
            <div className="mt-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="flex-1 overflow-y-auto py-4 space-y-3 pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                    m.role === "user"
                      ? "bg-[var(--primary)] text-white"
                      : "surface-subtle text-[var(--text)]"
                  }`}
                >
                  {m.text}
                </div>
                {m.provider && (
                  <span className="text-[10px] text-[var(--text-muted)] mt-1 px-1">
                    Source: {m.provider === "gemini" ? "Gemini AI (verified ledger)" : m.provider === "openai" ? "OpenAI (verified ledger)" : "Local Ledger Engine"}
                  </span>
                )}
              </div>
            ))}
            {asking && (
              <div className="surface-subtle rounded-2xl px-4 py-3 text-xs text-[var(--text-muted)] max-w-[220px] animate-pulse">
                Analyzing your ledger...
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 py-2.5 border-t border-[var(--border)]">
            {SAMPLE_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={asking}
                onClick={() => void sendQuestion(q)}
                className="text-xs px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors text-left"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion();
            }}
            className="flex gap-2 pt-2"
          >
            <input
              type="text"
              placeholder="Ask e.g. 'How much did we spend on food?' or 'Who owes me money?'"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="input-field"
            />
            <Button type="submit" disabled={asking}>
              <Send className="w-4 h-4" />
              {asking ? "Sending..." : "Ask"}
            </Button>
          </form>
        </div>

        {/* Live Context Sidebar */}
        <div className="lg:col-span-4 space-y-4">
          <div className="surface-card p-5 space-y-3">
            <h2 className="font-display font-bold text-base inline-flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[var(--primary)]" />
              Verified Context Snapshot
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Every AI answer is grounded strictly in these real-time numbers from your groups:
            </p>
            {totals && (
              <div className="space-y-2.5 pt-1 text-xs">
                <div className="surface-subtle rounded-xl p-3 flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">Group Spend (This Month)</span>
                  <span className="font-bold tabular-nums">{formatINR(totals.groupSpendingThisMonthPaise)}</span>
                </div>
                <div className="surface-subtle rounded-xl p-3 flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">Others Owe You</span>
                  <span className="font-bold text-[var(--primary)] tabular-nums">
                    {formatINR(totals.totalOwedToMePaise)}
                  </span>
                </div>
                <div className="surface-subtle rounded-xl p-3 flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">You Owe</span>
                  <span className="font-bold text-amber-warm tabular-nums">
                    {formatINR(totals.totalIOwePaise)}
                  </span>
                </div>
                <div className="surface-subtle rounded-xl p-3 flex justify-between items-center">
                  <span className="text-[var(--text-muted)]">Pending Settlements</span>
                  <span className="font-bold tabular-nums">{formatINR(totals.pendingSettlementsTotalPaise)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="surface-card p-5 space-y-2 text-xs text-[var(--text-muted)]">
            <p className="font-semibold text-[var(--text)]">Security &amp; Accuracy Guarantees</p>
            <ul className="space-y-1.5 list-disc pl-4">
              <li>Only groups you actively belong to are queried.</li>
              <li>All balances use exact integer-paise arithmetic.</li>
              <li>AI cannot edit expenses, budgets, or confirm payments.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
