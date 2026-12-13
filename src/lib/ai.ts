import { GoogleGenAI } from "@google/genai";
import { EXPENSE_CATEGORIES } from "./constants";
import { formatINR, toPaise } from "./money";
import { autoCategorizeExpense, parseReceiptText, parseVoiceExpenseText } from "./smart";
import { UserAISnapshot } from "./ai-context";

const GEMINI_MODEL = "gemini-2.5-flash";

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({ apiKey: key });
}

function buildCompactSnapshotForPrompt(snapshot: UserAISnapshot) {
  return {
    user: snapshot.user.name,
    totalsINR: {
      totalIOwe: formatINR(snapshot.totals.totalIOwePaise),
      totalOwedToMe: formatINR(snapshot.totals.totalOwedToMePaise),
      netGroupBalance: formatINR(snapshot.totals.netGroupBalancePaise, { showSign: true }),
      groupSpendingThisMonth: formatINR(snapshot.totals.groupSpendingThisMonthPaise),
      groupSpendingLastMonth: formatINR(snapshot.totals.groupSpendingLastMonthPaise),
      totalGroupSpendingAllTime: formatINR(snapshot.totals.totalGroupSpendingAllTimePaise),
      mySpendingThisMonth: formatINR(snapshot.totals.mySpendingThisMonthPaise),
      personalLentOutstanding: formatINR(snapshot.totals.personalLentOutstandingPaise),
      personalBorrowedOutstanding: formatINR(snapshot.totals.personalBorrowedOutstandingPaise),
      pendingSettlementsTotal: formatINR(snapshot.totals.pendingSettlementsTotalPaise),
    },
    groups: snapshot.groups.map((g) => ({
      name: g.name,
      type: g.type,
      members: g.memberCount,
      totalSpent: formatINR(g.totalSpentPaise),
      thisMonthSpent: formatINR(g.thisMonthSpentPaise),
      myBalance: formatINR(g.myBalancePaise, { showSign: true }),
    })),
    categories: snapshot.categoryComparison.map((c) => ({
      category: c.category,
      allTimeGroupTotal: formatINR(c.allTimeGroupPaise),
      thisMonthGroupTotal: formatINR(c.thisMonthGroupPaise),
      lastMonthGroupTotal: formatINR(c.lastMonthGroupPaise),
      thisMonthMyShare: formatINR(c.thisMonthMySharePaise),
      momDeltaPct: c.deltaPct,
    })),
    pendingSettlements: snapshot.settlementPlans.map((p) => ({
      group: p.groupName,
      transfers: p.suggestions.map((s) => `${s.fromName} pays ${s.toName} ${formatINR(s.amountPaise)}`),
    })),
    pendingRequests: snapshot.pendingRequests.map((r) => ({
      from: r.fromName,
      to: r.toName,
      amount: formatINR(r.amountPaise),
      reason: r.reason,
      status: r.status,
    })),
    upcomingRecurring: snapshot.upcomingRecurring.map((r) => ({
      title: r.title,
      group: r.groupName,
      amount: formatINR(r.amountPaise),
      nextDueDate: r.nextDueDate,
    })),
    recentExpenses: snapshot.recentExpenses.slice(0, 15).map((e) => ({
      date: e.date,
      title: e.title,
      group: e.groupName,
      category: e.category,
      amount: formatINR(e.amountPaise),
      myShare: formatINR(e.mySharePaise),
      paidBy: e.paidBy,
    })),
    budgets: snapshot.budgetRecommendations.map((b) => ({
      category: b.category,
      thisMonthMyShare: formatINR(b.currentMonthMySharePaise),
      configuredLimit: b.configuredLimitPaise ? formatINR(b.configuredLimitPaise) : "Not set",
      usagePct: b.usagePct,
      status: b.status,
    })),
  };
}

export function buildDeterministicAssistantAnswer(question: string, snapshot: UserAISnapshot): string {
  const q = question.toLowerCase();

  // Specific category question e.g. "How much did we spend on food?"
  const matchedCategory = snapshot.categoryComparison.find((c) => {
    const firstWord = c.category.split(" ")[0].toLowerCase();
    return q.includes(firstWord) || q.includes(c.category.toLowerCase());
  });
  if (matchedCategory && (q.includes("spend") || q.includes("spent") || q.includes("much") || q.includes("cost"))) {
    return `${matchedCategory.category} spending across your accessible groups:\n• This month (group total): ${formatINR(matchedCategory.thisMonthGroupPaise)}\n• Last month (group total): ${formatINR(matchedCategory.lastMonthGroupPaise)}\n• All-time group total: ${formatINR(matchedCategory.allTimeGroupPaise)}\n• Your share this month: ${formatINR(matchedCategory.thisMonthMySharePaise)}`;
  }

  if (q.includes("pending settlement") || (q.includes("settle") && !q.includes("how much"))) {
    const lines = snapshot.settlementPlans.flatMap((p) =>
      p.suggestions.length === 0
        ? [`• ${p.groupName}: All settled!`]
        : p.suggestions.map(
            (s) => `• ${p.groupName}: ${s.fromName} pays ${s.toName} ${formatINR(s.amountPaise)}`
          )
    );
    return lines.length > 0
      ? `Here are your suggested minimum settlements:\n${lines.join("\n")}`
      : "No pending settlements — every group is balanced!";
  }

  if (q.includes("who owes") || q.includes("owe") || q.includes("balance")) {
    const groupLines = snapshot.groups.map((g) => {
      if (g.myBalancePaise > 0) return `• ${g.name}: you are owed ${formatINR(g.myBalancePaise)}`;
      if (g.myBalancePaise < 0) return `• ${g.name}: you owe ${formatINR(Math.abs(g.myBalancePaise))}`;
      return `• ${g.name}: all settled!`;
    });
    const whoOwesLines = snapshot.settlementPlans.flatMap((p) =>
      p.suggestions
        .filter((s) => s.toUserId === snapshot.user.id || s.fromUserId === snapshot.user.id)
        .map((s) =>
          s.toUserId === snapshot.user.id
            ? `• ${s.fromName} owes you ${formatINR(s.amountPaise)} (${p.groupName})`
            : `• You owe ${s.toName} ${formatINR(s.amountPaise)} (${p.groupName})`
        )
    );
    return `Live Balance Summary:\n• Others owe you: ${formatINR(snapshot.totals.totalOwedToMePaise)}\n• You owe: ${formatINR(snapshot.totals.totalIOwePaise)}\n• Net position: ${formatINR(snapshot.totals.netGroupBalancePaise, { showSign: true })}\n\nDirect settlements:\n${whoOwesLines.join("\n") || "• All settled!"}\n\nBy group:\n${groupLines.join("\n")}`;
  }

  if (q.includes("highest") || q.includes("top") || q.includes("category")) {
    const topCats = snapshot.categoryComparison
      .slice(0, 5)
      .map((c, idx) => `${idx + 1}. ${c.category}: ${formatINR(c.allTimeGroupPaise)} (${formatINR(c.thisMonthGroupPaise)} this month)`)
      .join("\n");
    return `Your highest spending category is ${snapshot.highestCategory?.category ?? "N/A"} (${formatINR(snapshot.highestCategory?.allTimeGroupPaise ?? 0)}).\n\nTop categories:\n${topCats || "No categorized expenses yet."}`;
  }

  if (q.includes("this month") || q.includes("spend") || q.includes("spent")) {
    return `This month across your groups:\n• Total group spending this month: ${formatINR(snapshot.totals.groupSpendingThisMonthPaise)}\n• Your personal share this month: ${formatINR(snapshot.totals.mySpendingThisMonthPaise)}\n• Last month group spending: ${formatINR(snapshot.totals.groupSpendingLastMonthPaise)}\n• All-time tracked group total: ${formatINR(snapshot.totals.totalGroupSpendingAllTimePaise)}`;
  }

  if (q.includes("loan") || q.includes("lent") || q.includes("borrow")) {
    return `Personal Lending Summary:\n• Friends owe you: ${formatINR(snapshot.totals.personalLentOutstandingPaise)}\n• You borrowed: ${formatINR(snapshot.totals.personalBorrowedOutstandingPaise)}`;
  }

  if (q.includes("recurring") || q.includes("bill") || q.includes("due")) {
    const lines = snapshot.upcomingRecurring.map(
      (r) => `• ${r.title} (${r.groupName}): ${formatINR(r.amountPaise)} due ${r.nextDueDate}`
    );
    return lines.length ? `Upcoming recurring bills:\n${lines.join("\n")}` : "No active recurring bills found.";
  }

  return `Hi ${snapshot.user.name.split(" ")[0]}! Here is your live HISSA snapshot:\n• Group spending this month: ${formatINR(snapshot.totals.groupSpendingThisMonthPaise)}\n• Net group balance: ${formatINR(snapshot.totals.netGroupBalancePaise, { showSign: true })}\n• Highest category: ${snapshot.highestCategory?.category ?? "N/A"}\n• Pending settlements total: ${formatINR(snapshot.totals.pendingSettlementsTotalPaise)}`;
}

export async function askHissaAssistantAI(params: {
  question: string;
  snapshot: UserAISnapshot;
  history?: { role: "user" | "assistant"; text: string }[];
}): Promise<{ answer: string; provider: "gemini" | "openai" | "local-fallback"; model: string }> {
  const compactData = buildCompactSnapshotForPrompt(params.snapshot);
  const systemPrompt = [
    "You are HISSA AI Assistant, a friendly FinTech assistant for a group expense management app.",
    "STRICT RULES:",
    "1. Answer ONLY using the verified ledger JSON below. Never invent, estimate, or alter any financial figures.",
    "2. You are strictly READ-ONLY. Never claim you saved an expense, settled a debt, or confirmed a payment.",
    "3. Format currency in Indian Rupees (₹) concisely using clear bullet points when listing multiple items.",
    "4. If the requested data is absent from the ledger JSON, explicitly say so.",
    "",
    `VERIFIED_USER_LEDGER_JSON:\n${JSON.stringify(compactData)}`,
  ].join("\n");

  const ai = getGeminiClient();
  if (ai) {
    try {
      const historyText = (params.history ?? [])
        .slice(-4)
        .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
        .join("\n");
      const prompt = historyText
        ? `Recent conversation:\n${historyText}\n\nUser question: ${params.question}`
        : params.question;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.2,
        },
      });
      const text = response.text?.trim();
      if (text) {
        return { answer: text, provider: "gemini", model: GEMINI_MODEL };
      }
    } catch (err) {
      console.warn("Gemini assistant call failed, falling back:", err);
    }
  }

  // Secondary fallback via OpenAI if configured
  const openAiKey = process.env.OPENAI_API_KEY?.trim();
  if (openAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openAiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: params.question },
          ],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content?.trim();
        if (content) {
          return { answer: content, provider: "openai", model: "gpt-4o-mini" };
        }
      }
    } catch (err) {
      console.warn("OpenAI assistant fallback failed:", err);
    }
  }

  return {
    answer: buildDeterministicAssistantAnswer(params.question, params.snapshot),
    provider: "local-fallback",
    model: "deterministic-ledger-v1",
  };
}

export interface ParsedExpenseAIDraft {
  title: string;
  amountPaise: number | null;
  category: string;
  paymentMethod: "UPI" | "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";
  participantCount: number | null;
  mentionedNames: string[];
  splitMethod: "EQUAL" | "SELECTED";
  explanation: string;
  provider: "gemini" | "local-fallback";
}

export async function parseNaturalExpenseAI(params: {
  text: string;
  groupMemberNames: string[];
}): Promise<ParsedExpenseAIDraft> {
  const ai = getGeminiClient();
  if (ai) {
    try {
      const prompt = `Parse this natural-language shared expense into JSON.
Input: "${params.text}"
Group members: ${JSON.stringify(params.groupMemberNames)}
Allowed categories: ${JSON.stringify(EXPENSE_CATEGORIES)}
Allowed paymentMethods: ["UPI", "CASH", "BANK_TRANSFER", "CARD", "OTHER"]

Return valid JSON with keys:
- title: string (clean concise expense description)
- amountRupees: number | null (numeric value in INR)
- category: string (must be one of Allowed categories)
- paymentMethod: string (one of Allowed paymentMethods, default "UPI")
- participantCount: number | null (total people sharing if mentioned, e.g. "four friends" -> 4)
- mentionedNames: string[] (subset of Group members explicitly named)
- splitMethod: "EQUAL" | "SELECTED"
- explanation: string (1 short sentence explaining how it was split/parsed)`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const raw = response.text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        let amountPaise: number | null = null;
        if (typeof parsed.amountRupees === "number" && Number.isFinite(parsed.amountRupees) && parsed.amountRupees > 0) {
          amountPaise = toPaise(parsed.amountRupees);
        }
        const category = EXPENSE_CATEGORIES.includes(parsed.category)
          ? parsed.category
          : autoCategorizeExpense(parsed.title || params.text);
        const validMethods = ["UPI", "CASH", "BANK_TRANSFER", "CARD", "OTHER"] as const;
        const paymentMethod = validMethods.includes(parsed.paymentMethod) ? parsed.paymentMethod : "UPI";
        const mentionedNames = Array.isArray(parsed.mentionedNames)
          ? parsed.mentionedNames.filter((n: unknown) => typeof n === "string" && params.groupMemberNames.includes(n))
          : [];

        return {
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Shared Expense",
          amountPaise,
          category,
          paymentMethod,
          participantCount: typeof parsed.participantCount === "number" ? parsed.participantCount : null,
          mentionedNames,
          splitMethod: mentionedNames.length > 0 ? "SELECTED" : "EQUAL",
          explanation:
            typeof parsed.explanation === "string" && parsed.explanation.trim()
              ? parsed.explanation.trim()
              : "Parsed by Gemini AI — review and confirm before saving.",
          provider: "gemini",
        };
      }
    } catch (err) {
      console.warn("Gemini expense parse failed, falling back:", err);
    }
  }

  const fallback = parseVoiceExpenseText(params.text, params.groupMemberNames);
  return {
    title: fallback.title,
    amountPaise: fallback.amountPaise,
    category: fallback.category,
    paymentMethod: fallback.paymentMethod,
    participantCount: fallback.participantCount,
    mentionedNames: fallback.mentionedNames,
    splitMethod: fallback.suggestedSplitMethod,
    explanation: fallback.participantCount
      ? `Detected ${formatINR(fallback.amountPaise ?? 0)} for ${fallback.participantCount} people (${fallback.suggestedSplitMethod.toLowerCase()} split).`
      : "Parsed locally — review and confirm before saving.",
    provider: "local-fallback",
  };
}

export interface ScannedReceiptDraft {
  merchantName: string;
  amountPaise: number | null;
  date: string;
  category: string;
  items: { name: string; priceRupees?: number }[];
  ocrText: string;
  provider: "gemini" | "local-fallback";
}

export async function scanReceiptAI(params: {
  base64Data: string;
  mimeType: string;
  fileName: string;
  textContent?: string;
}): Promise<ScannedReceiptDraft> {
  const today = new Date().toISOString().slice(0, 10);
  const ai = getGeminiClient();

  if (ai && (params.mimeType.startsWith("image/") || params.mimeType === "application/pdf" || params.textContent)) {
    try {
      const instruction = `Extract structured receipt fields into JSON.
Allowed categories: ${JSON.stringify(EXPENSE_CATEGORIES)}
Return valid JSON with:
- merchantName: string
- totalAmountRupees: number | null
- date: string (YYYY-MM-DD format if visible, otherwise "${today}")
- category: string (from Allowed categories)
- items: array of { name: string, priceRupees?: number } (purchased line items if visible, max 12 items)
- summaryText: string (clean OCR summary)`;

      // Strip data URL prefix if present
      const pureBase64 = params.base64Data.includes(",")
        ? params.base64Data.split(",")[1]
        : params.base64Data;

      const contents = params.textContent
        ? `${instruction}\n\nReceipt Text:\n${params.textContent}`
        : [
            { text: instruction },
            { inlineData: { mimeType: params.mimeType, data: pureBase64 } },
          ];

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      });

      const raw = response.text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        let amountPaise: number | null = null;
        if (typeof parsed.totalAmountRupees === "number" && parsed.totalAmountRupees > 0) {
          amountPaise = toPaise(parsed.totalAmountRupees);
        }
        const merchantName =
          typeof parsed.merchantName === "string" && parsed.merchantName.trim()
            ? parsed.merchantName.trim()
            : params.fileName.replace(/\.[^/.]+$/, "");
        const category = EXPENSE_CATEGORIES.includes(parsed.category)
          ? parsed.category
          : autoCategorizeExpense(merchantName, parsed.summaryText || "");
        const dateValid = typeof parsed.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date)
          ? parsed.date
          : today;

        return {
          merchantName,
          amountPaise,
          date: dateValid,
          category,
          items: Array.isArray(parsed.items) ? parsed.items.slice(0, 12) : [],
          ocrText: typeof parsed.summaryText === "string" ? parsed.summaryText : "",
          provider: "gemini",
        };
      }
    } catch (err) {
      console.warn("Gemini receipt scan failed, falling back:", err);
    }
  }

  // Deterministic offline fallback
  const sourceText =
    params.textContent ||
    params.fileName.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");
  const fallback = parseReceiptText(sourceText);
  return {
    merchantName: fallback.merchant || "Uploaded Receipt",
    amountPaise: fallback.amountPaise,
    date: today,
    category: fallback.category,
    items: [],
    ocrText: params.textContent || `Filename heuristic: ${sourceText}`,
    provider: "local-fallback",
  };
}

export async function enhanceFinancialInsightsAI(snapshot: UserAISnapshot): Promise<{
  narrative: string;
  tips: string[];
  provider: "gemini" | "local-fallback";
}> {
  const ai = getGeminiClient();
  if (ai && snapshot.recentExpenses.length > 0) {
    try {
      const compact = buildCompactSnapshotForPrompt(snapshot);
      const prompt = `Based strictly on these exact database figures, write a concise 2-sentence financial summary and 3 practical saving/budget tips for the group. Never invent or change any number.
Return JSON: { "narrative": string, "tips": string[] }
Data: ${JSON.stringify({
        totals: compact.totalsINR,
        categories: compact.categories,
        budgets: compact.budgets,
        deterministicInsights: snapshot.deterministicInsights,
      })}`;

      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });
      const raw = response.text?.trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.narrative === "string" && Array.isArray(parsed.tips)) {
          return {
            narrative: parsed.narrative,
            tips: parsed.tips.slice(0, 4).filter((t: unknown) => typeof t === "string"),
            provider: "gemini",
          };
        }
      }
    } catch (err) {
      console.warn("Gemini insights enhancement failed, falling back:", err);
    }
  }

  const delta = snapshot.totals.groupSpendMoMDeltaPaise;
  const narrative =
    snapshot.totals.groupSpendingLastMonthPaise > 0
      ? `Your groups spent ${formatINR(snapshot.totals.groupSpendingThisMonthPaise)} this month (${delta >= 0 ? "+" : "-"}${formatINR(Math.abs(delta))} vs last month). ${snapshot.highestCategory ? `${snapshot.highestCategory.category} is your largest spending category.` : ""}`
      : `Your groups have tracked ${formatINR(snapshot.totals.totalGroupSpendingAllTimePaise)} overall, with ${formatINR(snapshot.totals.mySpendingThisMonthPaise)} as your share this month.`;

  const tips = snapshot.budgetRecommendations.slice(0, 3).map((b) => b.tip);
  return {
    narrative,
    tips:
      tips.length > 0
        ? tips
        : ["Log recurring bills and common fund targets to unlock tailored budget recommendations."],
    provider: "local-fallback",
  };
}
