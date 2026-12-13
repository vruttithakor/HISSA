"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Mic,
  Paperclip,
  Plus,
  ScanLine,
  Sparkles,
  Users,
} from "lucide-react";
import { Modal, Button, Avatar, Badge } from "./ui/Primitives";
import { CURRENCIES, EXPENSE_CATEGORIES, PAYMENT_METHODS, SPLIT_METHODS } from "@/lib/constants";
import { calculateExpenseSplits, convertMinorToInrPaise, formatINR, SplitMethod, toPaise } from "@/lib/money";
import { autoCategorizeExpense, parseReceiptText, parseVoiceExpenseText } from "@/lib/smart";
import { useToast } from "./ToastProvider";
import { useOfflineQueue } from "./OfflineQueueProvider";

export interface SimpleMember {
  id: string;
  name: string;
  avatarColor?: string;
}

export interface SimpleGroupOption {
  id: string;
  name: string;
  type: string;
  members: SimpleMember[];
}

export function QuickAddExpenseModal({
  open,
  onClose,
  groups,
  defaultGroupId,
  currentUserId,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  groups: SimpleGroupOption[];
  defaultGroupId?: string;
  currentUserId: string;
  onSaved?: () => void;
}) {
  const { toast } = useToast();
  const { isOnline, enqueueExpense } = useOfflineQueue();

  const [groupId, setGroupId] = useState(defaultGroupId || groups[0]?.id || "");
  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currencyCode, setCurrencyCode] = useState("INR");
  const [category, setCategory] = useState<string>("Food & Dining");
  const [categoryManuallySet, setCategoryManuallySet] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER">("UPI");
  const [splitMethod, setSplitMethod] = useState<SplitMethod>("EQUAL");
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  // Smart voice & OCR helpers
  const [smartText, setSmartText] = useState("");
  const [listening, setListening] = useState(false);
  const [parsingAI, setParsingAI] = useState(false);
  const [aiDraftSummary, setAiDraftSummary] = useState<string | null>(null);
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [scannedReceiptInfo, setScannedReceiptInfo] = useState<{
    merchantName: string;
    date: string;
    category: string;
    amountPaise: number | null;
    items: { name: string; priceRupees?: number }[];
    provider: string;
  } | null>(null);

  // Payers (single or multi)
  const [multiPayer, setMultiPayer] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState(currentUserId);
  const [multiPayerAmounts, setMultiPayerAmounts] = useState<Record<string, string>>({});

  // Participants & split inputs
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [customInputs, setCustomInputs] = useState<Record<string, string>>({});
  const [guestName, setGuestName] = useState("");
  const [includeGuest, setIncludeGuest] = useState(false);

  // Receipt upload
  const [receipt, setReceipt] = useState<{
    fileName: string;
    mimeType: string;
    fileSize: number;
    dataUrl: string;
    ocrText?: string;
    extractedAmountPaise?: number;
    extractedMerchant?: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<{ title: string } | null>(null);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === groupId) || groups[0],
    [groups, groupId]
  );

  useEffect(() => {
    if (defaultGroupId) setGroupId(defaultGroupId);
    else if (!groupId && groups[0]) setGroupId(groups[0].id);
  }, [defaultGroupId, groups, groupId]);

  useEffect(() => {
    if (activeGroup) {
      const ids = activeGroup.members.map((m) => m.id);
      setSelectedIds(ids);
      if (!ids.includes(singlePayerId)) {
        setSinglePayerId(ids.includes(currentUserId) ? currentUserId : ids[0] || "");
      }
      const equalPct = ids.length > 0 ? (100 / ids.length).toFixed(2) : "0";
      const initCustom: Record<string, string> = {};
      ids.forEach((id) => {
        initCustom[id] = splitMethod === "SHARES" ? "1" : splitMethod === "PERCENTAGE" ? equalPct : "";
      });
      setCustomInputs(initCustom);
    }
  }, [activeGroup?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!title.trim() || categoryManuallySet) return;
    setCategory(autoCategorizeExpense(title, notes));
  }, [title, notes, categoryManuallySet]);

  const currencyInfo = CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0];

  const parsedAmount = useMemo(() => {
    try {
      if (!amountInput.trim()) return 0;
      const minor = toPaise(amountInput);
      if (minor <= 0) return 0;
      if (currencyCode === "INR") return minor;
      return convertMinorToInrPaise(minor, currencyInfo.rateToInrMicro);
    } catch {
      return 0;
    }
  }, [amountInput, currencyCode, currencyInfo.rateToInrMicro]);

  const originalMinor = useMemo(() => {
    try {
      return amountInput.trim() ? toPaise(amountInput) : 0;
    } catch {
      return 0;
    }
  }, [amountInput]);

  // Live preview of calculated splits
  const splitPreview = useMemo(() => {
    if (parsedAmount <= 0 || selectedIds.length === 0) {
      return { valid: false, message: "Enter amount and select participants", splits: [] as { userId: string; owedPaise: number }[] };
    }
    try {
      const participantInputs = selectedIds.map((uid) => {
        const raw = customInputs[uid] ?? "";
        if (splitMethod === "EXACT" || splitMethod === "UNEQUAL") {
          return { userId: uid, exactPaise: raw.trim() ? toPaise(raw) : 0 };
        }
        if (splitMethod === "PERCENTAGE") {
          const pct = Number(raw || "0");
          return { userId: uid, percentageBps: Math.round(pct * 100) };
        }
        if (splitMethod === "SHARES") {
          const w = Math.max(0, Math.round(Number(raw || "1")));
          return { userId: uid, shareWeight: w };
        }
        return { userId: uid };
      });

      const splits = calculateExpenseSplits(parsedAmount, splitMethod, participantInputs);
      return { valid: true, message: "Split balanced ✓", splits };
    } catch (err) {
      return {
        valid: false,
        message: err instanceof Error ? err.message : "Invalid split",
        splits: [],
      };
    }
  }, [parsedAmount, selectedIds, customInputs, splitMethod]);

  const applyLocalSmartText = (textToParse: string) => {
    const memberNames = activeGroup?.members.map((m) => m.name) ?? [];
    const parsed = parseVoiceExpenseText(textToParse, memberNames);
    setTitle(parsed.title);
    if (parsed.amountPaise) {
      setAmountInput((parsed.amountPaise / 100).toString());
    }
    setCategory(parsed.category);
    setCategoryManuallySet(true);
    setPaymentMethod(parsed.paymentMethod);

    if (parsed.mentionedNames.length > 0 && activeGroup) {
      const matchedIds = activeGroup.members
        .filter((m) => parsed.mentionedNames.includes(m.name) || m.id === currentUserId)
        .map((m) => m.id);
      if (matchedIds.length > 0) {
        setSelectedIds(matchedIds);
        setSplitMethod("SELECTED");
      }
    } else if (parsed.participantCount && activeGroup) {
      setSelectedIds(activeGroup.members.slice(0, parsed.participantCount).map((m) => m.id));
      setSplitMethod("EQUAL");
    }
    setAiDraftSummary(
      `Extracted: ${parsed.title}${parsed.amountPaise ? ` • ${formatINR(parsed.amountPaise)}` : ""} • ${parsed.category}${parsed.participantCount ? ` • ${parsed.participantCount} friends (Equal split)` : ""}. Review & save below.`
    );
  };

  const handleParseSmartText = async (textToParse: string) => {
    if (!textToParse.trim()) return;
    setAiDraftSummary(null);
    if (!isOnline) {
      applyLocalSmartText(textToParse);
      toast("Smart-filled offline!", "info");
      return;
    }

    setParsingAI(true);
    try {
      const res = await fetch("/api/ai/parse-expense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToParse.trim(),
          groupId: activeGroup?.id ?? null,
        }),
      });
      if (!res.ok) {
        applyLocalSmartText(textToParse);
        return;
      }
      const { draft } = await res.json();
      setTitle(draft.title || "Shared Expense");
      if (draft.amountPaise) {
        setAmountInput((draft.amountPaise / 100).toString());
      }
      if (draft.category) {
        setCategory(draft.category);
        setCategoryManuallySet(true);
      }
      if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);

      if (Array.isArray(draft.matchedMemberIds) && draft.matchedMemberIds.length > 0 && activeGroup) {
        const ids = Array.from(new Set([currentUserId, ...draft.matchedMemberIds])).filter((id) =>
          activeGroup.members.some((m) => m.id === id)
        );
        if (ids.length > 0) {
          setSelectedIds(ids);
          setSplitMethod("SELECTED");
        }
      } else if (typeof draft.participantCount === "number" && draft.participantCount > 0 && activeGroup) {
        setSelectedIds(activeGroup.members.slice(0, draft.participantCount).map((m) => m.id));
        setSplitMethod("EQUAL");
      }

      setAiDraftSummary(
        `${draft.provider === "gemini" ? "Gemini AI" : "Smart Parser"}: ${draft.explanation} Review details and click Save Expense to confirm.`
      );
      toast("AI extracted expense draft — please review before saving!", "info");
    } catch {
      applyLocalSmartText(textToParse);
    } finally {
      setParsingAI(false);
    }
  };

  const handleVoiceMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      toast("Voice mic unavailable in this browser — type a quick sentence like 'Paid 640 for dinner on UPI' instead.", "info");
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rec = new (SpeechRec as any)();
    rec.lang = "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => {
      const transcript = event.results[0][0].transcript;
      setSmartText(transcript);
      handleParseSmartText(transcript);
      setListening(false);
    };
    rec.onerror = () => {
      setListening(false);
      toast("Could not capture audio. Try typing in the Quick Smart Entry bar.", "info");
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      toast("Please choose a receipt smaller than 3.5 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || "");
      let textContent = "";

      if (file.type.startsWith("text/")) {
        try {
          textContent = atob(dataUrl.split(",")[1] || "");
        } catch {
          // ignore
        }
      }

      setReceipt({
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileSize: file.size,
        dataUrl,
        ocrText: textContent || undefined,
      });

      if (!isOnline) {
        const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
        const parsed = parseReceiptText(textContent || cleanName);
        if (parsed.amountPaise) setAmountInput((parsed.amountPaise / 100).toFixed(2));
        if (parsed.merchant && !title) setTitle(parsed.merchant);
        setCategory(parsed.category);
        toast(`Attached receipt: ${file.name}`, "info");
        return;
      }

      setScanningReceipt(true);
      try {
        const res = await fetch("/api/ai/scan-receipt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            mimeType: file.type || "image/png",
            dataUrl,
            textContent: textContent || undefined,
          }),
        });
        if (res.ok) {
          const { scanned } = await res.json();
          setScannedReceiptInfo(scanned);
          if (scanned.amountPaise) {
            setAmountInput((scanned.amountPaise / 100).toFixed(2));
          }
          if (scanned.merchantName) {
            setTitle(scanned.merchantName);
          }
          if (scanned.date) {
            setExpenseDate(scanned.date);
          }
          if (scanned.category) {
            setCategory(scanned.category);
            setCategoryManuallySet(true);
          }
          setReceipt({
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            fileSize: file.size,
            dataUrl,
            ocrText: scanned.ocrText || textContent || undefined,
            extractedAmountPaise: scanned.amountPaise ?? undefined,
            extractedMerchant: scanned.merchantName ?? undefined,
          });
          toast("Receipt scanned! Review extracted fields before saving.", "success");
        } else {
          const err = await res.json().catch(() => ({}));
          toast(err.error || "Could not scan receipt automatically; attached as file.", "info");
        }
      } catch {
        toast("Receipt attached (AI scanner unavailable offline).", "info");
      } finally {
        setScanningReceipt(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleParticipant = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const submitExpense = async (forceDuplicate = false) => {
    setErrorMsg(null);
    if (!activeGroup) {
      setErrorMsg("Please create or join a group first.");
      return;
    }
    if (!title.trim()) {
      setErrorMsg("Enter a short title for this expense.");
      return;
    }
    if (parsedAmount <= 0) {
      setErrorMsg("Enter a valid amount greater than ₹0.");
      return;
    }
    if (!splitPreview.valid) {
      setErrorMsg(splitPreview.message);
      return;
    }

    let payers: { userId: string; paidPaise: number }[];
    if (!multiPayer) {
      payers = [{ userId: singlePayerId, paidPaise: parsedAmount }];
    } else {
      payers = activeGroup.members
        .map((m) => ({
          userId: m.id,
          paidPaise: multiPayerAmounts[m.id]?.trim() ? toPaise(multiPayerAmounts[m.id]) : 0,
        }))
        .filter((p) => p.paidPaise > 0);
      const totalPaid = payers.reduce((s, p) => s + p.paidPaise, 0);
      if (totalPaid !== parsedAmount) {
        setErrorMsg(
          `Multiple payers total (${formatINR(totalPaid)}) must equal ${formatINR(parsedAmount)}`
        );
        return;
      }
    }

    const participantsPayload = selectedIds.map((uid) => {
      const raw = customInputs[uid] ?? "";
      return {
        userId: uid,
        exactPaise:
          splitMethod === "EXACT" || splitMethod === "UNEQUAL"
            ? raw.trim()
              ? toPaise(raw)
              : 0
            : undefined,
        percentageBps:
          splitMethod === "PERCENTAGE" ? Math.round(Number(raw || "0") * 100) : undefined,
        shareWeight:
          splitMethod === "SHARES" ? Math.max(0, Math.round(Number(raw || "1"))) : 1,
      };
    });

    if (includeGuest && guestName.trim()) {
      participantsPayload.push({
        userId: currentUserId,
        exactPaise: undefined,
        percentageBps: undefined,
        shareWeight: 0,
        // guest metadata tracked alongside
      });
    }

    const payload = {
      groupId: activeGroup.id,
      title: title.trim(),
      amountPaise: parsedAmount,
      originalAmountMinor: originalMinor || parsedAmount,
      originalCurrency: currencyCode,
      exchangeRateMicro: currencyInfo.rateToInrMicro,
      category,
      paymentMethod,
      splitMethod,
      expenseDate: new Date(`${expenseDate}T12:00:00`).toISOString(),
      notes: notes.trim() || (includeGuest && guestName.trim() ? `Guest joined: ${guestName.trim()}` : undefined),
      payers,
      participants: participantsPayload,
      receipt: receipt ?? undefined,
      forceDuplicate,
    };

    if (!isOnline) {
      enqueueExpense(payload);
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (res.status === 409 && json.duplicateWarning) {
        setDuplicateWarning(json.duplicateWarning);
        setErrorMsg(json.error);
        setSubmitting(false);
        return;
      }
      if (!res.ok) {
        setErrorMsg(json.error || "Could not save expense");
        setSubmitting(false);
        return;
      }

      toast(`Saved "${title.trim()}" (${formatINR(parsedAmount)})! Balances updated.`, "success");
      setTitle("");
      setAmountInput("");
      setNotes("");
      setSmartText("");
      setReceipt(null);
      setScannedReceiptInfo(null);
      setAiDraftSummary(null);
      setDuplicateWarning(null);
      setCategoryManuallySet(false);
      onSaved?.();
      onClose();
    } catch {
      setErrorMsg("Network error while saving. Try offline mode or retry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Shared Expense"
      subtitle="Takes seconds — balances update automatically for everyone."
      maxWidth="max-w-2xl"
    >
      {groups.length === 0 ? (
        <div className="py-6 text-center space-y-3">
          <Users className="w-10 h-10 mx-auto text-[var(--primary)]" />
          <p className="text-sm text-[var(--text-muted)]">
            Create or join a group first before recording a shared expense.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Smart Voice / Natural Language AI Bar */}
          <div className="surface-subtle rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--primary)]">
                <Sparkles className="w-3.5 h-3.5" />
                AI Smart Entry (Voice or Natural Language)
              </span>
              <button
                type="button"
                onClick={handleVoiceMic}
                className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium transition-colors ${
                  listening
                    ? "bg-red-500 text-white"
                    : "bg-[var(--card)] border border-[var(--border)] text-[var(--text)] hover:bg-[var(--mint)]"
                }`}
              >
                <Mic className="w-3.5 h-3.5" />
                {listening ? "Listening..." : "Speak"}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={smartText}
                onChange={(e) => setSmartText(e.target.value)}
                placeholder='Try: "I paid ₹2000 for dinner for four friends" or "Paid 640 for dinner with Rahul on UPI"'
                className="input-field text-xs py-1.5"
              />
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={parsingAI}
                onClick={() => void handleParseSmartText(smartText)}
              >
                {parsingAI ? "Analyzing..." : "Fill"}
              </Button>
            </div>
            {aiDraftSummary && (
              <div className="rounded-lg bg-[var(--mint)] text-[var(--mint-text)] px-3 py-1.5 text-[11px] font-medium">
                {aiDraftSummary}
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {duplicateWarning && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  onClick={() => submitExpense(true)}
                  disabled={submitting}
                >
                  Save Anyway
                </Button>
              )}
            </div>
          )}

          {/* Row 1: Group & Amount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Group</label>
              <select
                value={activeGroup?.id ?? ""}
                onChange={(e) => setGroupId(e.target.value)}
                className="input-field"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.members.length} members)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                Amount ({currencyCode})
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Currency"
                  value={currencyCode}
                  onChange={(e) => setCurrencyCode(e.target.value)}
                  className="input-field w-24 shrink-0"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="input-field font-semibold text-base tabular-nums"
                />
              </div>
              {currencyCode !== "INR" && parsedAmount > 0 && (
                <p className="text-[11px] text-[var(--primary)] mt-1">
                  Converted to base ledger: {formatINR(parsedAmount)}
                </p>
              )}
            </div>
          </div>

          {/* Row 2: Title & Category & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Title</label>
              <input
                type="text"
                placeholder="e.g. Dinner at Meghana Foods"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Date</label>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setCategoryManuallySet(true);
                }}
                className="input-field"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                className="input-field"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm.value} value={pm.value}>
                    {pm.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Paid By (Single or Multi) */}
          <div className="surface-subtle rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[var(--text)]">Paid by</label>
              <button
                type="button"
                onClick={() => setMultiPayer(!multiPayer)}
                className="text-xs font-medium text-[var(--primary)] hover:underline"
              >
                {multiPayer ? "Switch to single payer" : "+ Multiple people paid"}
              </button>
            </div>
            {!multiPayer ? (
              <select
                value={singlePayerId}
                onChange={(e) => setSinglePayerId(e.target.value)}
                className="input-field"
              >
                {activeGroup?.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id === currentUserId ? `${m.name} (You)` : m.name}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {activeGroup?.members.map((m) => (
                  <div key={m.id} className="flex items-center justify-between gap-2 bg-[var(--card)] rounded-lg px-2.5 py-1.5 border border-[var(--border)]">
                    <span className="text-xs font-medium truncate">{m.name}</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="₹0"
                      value={multiPayerAmounts[m.id] ?? ""}
                      onChange={(e) =>
                        setMultiPayerAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))
                      }
                      className="w-24 text-right text-xs border border-[var(--border)] rounded-md px-2 py-1 bg-[var(--bg)] tabular-nums"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Split Method & Participants */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[var(--text)]">Split Method</label>
              <Badge variant={splitPreview.valid ? "green" : "amber"}>{splitPreview.message}</Badge>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {SPLIT_METHODS.map((sm) => (
                <button
                  key={sm.value}
                  type="button"
                  onClick={() => setSplitMethod(sm.value)}
                  className={`px-2 py-2 rounded-xl text-xs font-medium border transition-colors ${
                    splitMethod === sm.value
                      ? "bg-[var(--primary)] text-white border-[var(--primary)]"
                      : "bg-[var(--card)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]"
                  }`}
                >
                  {sm.short}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {activeGroup?.members.map((m) => {
                const included = selectedIds.includes(m.id);
                const computed = splitPreview.splits.find((s) => s.userId === m.id);
                return (
                  <div
                    key={m.id}
                    className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 border transition-colors ${
                      included
                        ? "border-[var(--border)] bg-[var(--card)]"
                        : "border-transparent bg-[var(--bg-subtle)] opacity-60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleParticipant(m.id)}
                      className="flex items-center gap-2.5 text-left flex-1 min-w-0"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                          included
                            ? "bg-[var(--primary)] border-[var(--primary)] text-white"
                            : "border-[var(--border)] bg-[var(--card)]"
                        }`}
                      >
                        {included && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <Avatar name={m.name} color={m.avatarColor} size="sm" />
                      <span className="text-sm font-medium truncate">
                        {m.id === currentUserId ? `${m.name} (You)` : m.name}
                      </span>
                    </button>

                    {included && (splitMethod === "EXACT" || splitMethod === "UNEQUAL" || splitMethod === "PERCENTAGE" || splitMethod === "SHARES") && (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step={splitMethod === "SHARES" ? "1" : "0.01"}
                          min="0"
                          placeholder={splitMethod === "SHARES" ? "1" : splitMethod === "PERCENTAGE" ? "%" : "₹0"}
                          value={customInputs[m.id] ?? ""}
                          onChange={(e) =>
                            setCustomInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          className="w-24 text-right text-xs border border-[var(--border)] rounded-lg px-2 py-1.5 bg-[var(--bg)] tabular-nums"
                        />
                        <span className="text-[11px] text-[var(--text-muted)] w-6">
                          {splitMethod === "PERCENTAGE" ? "%" : splitMethod === "SHARES" ? "sh" : "₹"}
                        </span>
                      </div>
                    )}

                    <span className="text-xs font-semibold tabular-nums text-[var(--text)] min-w-[64px] text-right">
                      {included && computed ? formatINR(computed.owedPaise) : "Absent"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Guest & AI Receipt Scanner & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">
                AI Receipt Scanner (Image, PDF, or .txt)
              </label>
              <label className="flex items-center gap-2 input-field cursor-pointer text-xs text-[var(--text-muted)]">
                {scanningReceipt ? (
                  <ScanLine className="w-4 h-4 shrink-0 text-[var(--primary)] animate-pulse" />
                ) : (
                  <Paperclip className="w-4 h-4 shrink-0" />
                )}
                <span className="truncate">
                  {scanningReceipt
                    ? "Scanning receipt with AI..."
                    : receipt
                    ? receipt.fileName
                    : "Upload or scan receipt"}
                </span>
                <input type="file" accept="image/*,.pdf,.txt" onChange={handleReceiptUpload} className="hidden" />
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-muted)] mb-1">Notes</label>
              <input
                type="text"
                placeholder="Optional note or split reason"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {scannedReceiptInfo && (
            <div className="surface-subtle rounded-xl p-3 space-y-2 text-xs border border-[var(--primary)]/30">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--primary)] inline-flex items-center gap-1.5">
                  <ScanLine className="w-3.5 h-3.5" />
                  Receipt Extracted ({scannedReceiptInfo.provider === "gemini" ? "Gemini Vision" : "OCR Fallback"})
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">Review fields above before saving</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                <div>
                  <span className="text-[var(--text-muted)]">Merchant:</span>{" "}
                  <strong className="text-[var(--text)]">{scannedReceiptInfo.merchantName}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Date:</span>{" "}
                  <strong className="text-[var(--text)]">{scannedReceiptInfo.date}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Category:</span>{" "}
                  <strong className="text-[var(--text)]">{scannedReceiptInfo.category}</strong>
                </div>
                <div>
                  <span className="text-[var(--text-muted)]">Total:</span>{" "}
                  <strong className="text-[var(--text)]">
                    {scannedReceiptInfo.amountPaise ? formatINR(scannedReceiptInfo.amountPaise) : "Not found"}
                  </strong>
                </div>
              </div>
              {scannedReceiptInfo.items.length > 0 && (
                <div className="pt-1 border-t border-[var(--border)]">
                  <p className="text-[11px] text-[var(--text-muted)] mb-1">Detected Line Items:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {scannedReceiptInfo.items.map((item, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded-md bg-[var(--card)] border border-[var(--border)] text-[11px]"
                      >
                        {item.name}
                        {typeof item.priceRupees === "number" ? ` (₹${item.priceRupees})` : ""}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer">
              <input
                type="checkbox"
                checked={includeGuest}
                onChange={(e) => setIncludeGuest(e.target.checked)}
                className="rounded border-[var(--border)]"
              />
              Note a guest participant
            </label>
            {includeGuest && (
              <input
                type="text"
                placeholder="Guest name"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="input-field w-44 text-xs py-1.5"
              />
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--border)]">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => submitExpense(false)}
              disabled={submitting}
            >
              <Plus className="w-4 h-4" />
              {submitting ? "Saving..." : isOnline ? "Save Expense" : "Save Offline"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
