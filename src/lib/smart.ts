import { EXPENSE_CATEGORIES } from "./constants";
import { formatINR, toPaise } from "./money";

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  "Food & Dining": [
    "dinner", "lunch", "breakfast", "chai", "coffee", "tea", "swiggy", "zomato",
    "biryani", "pizza", "burger", "cafe", "restaurant", "mess", "tiffin", "snacks", "ice cream",
  ],
  Groceries: [
    "grocery", "groceries", "milk", "bread", "vegetables", "fruits", "blinkit",
    "zepto", "instamart", "dmart", "bigbasket", "ration", "eggs", "paneer",
  ],
  "Rent & Utilities": [
    "rent", "electricity", "light bill", "wifi", "wi-fi", "fibernet", "jiofiber", "internet", "broadband", "water",
    "gas", "cylinder", "maintenance", "maid", "cook", "cleaning", "laundry", "pg",
  ],
  Transport: [
    "uber", "ola", "rapido", "auto", "cab", "taxi", "metro", "bus", "train",
    "flight", "fuel", "petrol", "diesel", "parking", "toll", "scooter",
  ],
  Accommodation: [
    "hotel", "hostel", "airbnb", "resort", "homestay", "villa", "stay", "room", "booking",
  ],
  "Tickets & Activities": [
    "movie", "ticket", "entry", "museum", "park", "boating", "trek", "concert", "show", "kayak",
  ],
  Shopping: ["amazon", "flipkart", "myntra", "clothes", "shoes", "supplies", "bulb", "extension"],
  "Health & Pharmacy": ["medicine", "pharmacy", "apollo", "doctor", "clinic", "first aid", "hospital"],
  Subscriptions: ["netflix", "spotify", "youtube", "prime", "hotstar", "icloud", "subscription", "plan"],
};

export function autoCategorizeExpense(title: string, description?: string): string {
  const haystack = `${title} ${description ?? ""}`.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((kw) => haystack.includes(kw))) {
      return category;
    }
  }
  return EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
}

export interface ParsedVoiceExpense {
  title: string;
  amountPaise: number | null;
  category: string;
  paymentMethod: "UPI" | "CASH" | "BANK_TRANSFER" | "CARD" | "OTHER";
  mentionedNames: string[];
  participantCount: number | null;
  suggestedSplitMethod: "EQUAL" | "SELECTED";
}

const WORD_NUMBERS: Record<string, number> = {
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

/**
 * Deterministic natural-language parser for voice or quick-text expense entry.
 * Example: "Paid 640 for dinner at Domino's with Rahul and Jay on UPI"
 * Example: "I paid ₹2000 for dinner for four friends."
 */
export function parseVoiceExpenseText(text: string, groupMemberNames: string[] = []): ParsedVoiceExpense {
  const normalized = text.trim();
  const amountMatch = normalized.match(/(?:rs\.?|inr|₹)?\s*(\d{1,7}(?:,\d{3})*(?:\.\d{1,2})?)/i);
  let amountPaise: number | null = null;
  if (amountMatch) {
    try {
      amountPaise = toPaise(amountMatch[1].replace(/,/g, ""));
    } catch {
      amountPaise = null;
    }
  }

  let paymentMethod: ParsedVoiceExpense["paymentMethod"] = "UPI";
  const lower = normalized.toLowerCase();
  if (lower.includes("cash")) paymentMethod = "CASH";
  else if (lower.includes("card") || lower.includes("credit") || lower.includes("debit")) paymentMethod = "CARD";
  else if (lower.includes("bank") || lower.includes("neft") || lower.includes("imps")) paymentMethod = "BANK_TRANSFER";

  const mentionedNames = groupMemberNames.filter((name) => {
    const first = name.split(" ")[0].toLowerCase();
    return first.length >= 2 && lower.includes(first);
  });

  // Detect participant count from phrases like "for four friends", "for 4 people", "between 5"
  let participantCount: number | null = mentionedNames.length > 0 ? mentionedNames.length + 1 : null;
  const countMatch = lower.match(/\b(?:for|among|between|split\s+by)\s+(\d+|two|three|four|five|six|seven|eight|nine|ten)\s*(?:friends?|people|members?|persons?|pax)?\b/i);
  if (countMatch) {
    const raw = countMatch[1].toLowerCase();
    const num = WORD_NUMBERS[raw] ?? Number(raw);
    if (Number.isInteger(num) && num >= 1 && num <= 50) {
      participantCount = num;
    }
  }

  // Extract a clean title by stripping filler phrases
  let title = normalized
    .replace(/^(i\s+)?(paid|spent|bought|added)\s+/i, "")
    .replace(/(?:rs\.?|inr|₹)?\s*\d{1,7}(?:,\d{3})*(?:\.\d{1,2})?/i, "")
    .replace(/\b(for|on|via|by|using)\s+(upi|cash|card|bank transfer)\b/gi, "")
    .replace(/\b(?:for|among|between)\s+(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s+(?:friends?|people|members?|persons?|pax)\b/gi, "")
    .replace(/\bwith\s+.+$/i, "")
    .replace(/^\s*(for|on)\s+/i, "")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!title) title = "Shared Expense";
  title = title.charAt(0).toUpperCase() + title.slice(1);

  return {
    title,
    amountPaise,
    category: autoCategorizeExpense(title, normalized),
    paymentMethod,
    mentionedNames,
    participantCount,
    suggestedSplitMethod: mentionedNames.length > 0 ? "SELECTED" : "EQUAL",
  };
}

/**
 * Heuristic OCR text extractor for receipts (works completely offline without external AI APIs).
 */
export function parseReceiptText(rawText: string): {
  merchant: string | null;
  amountPaise: number | null;
  category: string;
} {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const merchant = lines[0]?.slice(0, 48) ?? null;

  const totalLine = lines.find((l) => /(total|grand\s*total|amount\s*due|net\s*payable|paid)/i.test(l));
  const target = totalLine ?? rawText;
  const matches = [...target.matchAll(/(?:₹|rs\.?|inr)?\s*(\d{1,6}(?:,\d{3})*(?:\.\d{1,2})?)/gi)];

  let bestPaise: number | null = null;
  for (const m of matches) {
    try {
      const p = toPaise(m[1].replace(/,/g, ""));
      if (p > 0 && (bestPaise === null || p > bestPaise)) {
        bestPaise = p;
      }
    } catch {
      // ignore non-monetary token
    }
  }

  return {
    merchant,
    amountPaise: bestPaise,
    category: autoCategorizeExpense(merchant ?? "", rawText),
  };
}

export interface DuplicateCandidate {
  id: string;
  title: string;
  amountPaise: number;
  expenseDate: Date | string;
}

/**
 * Detects potential duplicate expenses within 48 hours with the same amount and similar title.
 */
export function findPotentialDuplicates(
  amountPaise: number,
  title: string,
  expenseDate: Date,
  existing: DuplicateCandidate[]
): DuplicateCandidate[] {
  const targetTitle = title.trim().toLowerCase();
  const windowMs = 48 * 60 * 60 * 1000;
  return existing.filter((item) => {
    if (item.amountPaise !== amountPaise) return false;
    const diff = Math.abs(new Date(item.expenseDate).getTime() - expenseDate.getTime());
    if (diff > windowMs) return false;
    const existingTitle = item.title.trim().toLowerCase();
    return (
      existingTitle === targetTitle ||
      existingTitle.includes(targetTitle) ||
      targetTitle.includes(existingTitle)
    );
  });
}

export interface FinancialInsight {
  id: string;
  severity: "info" | "warning" | "positive";
  title: string;
  description: string;
}

export function generateInsights(params: {
  monthlySpendPaise: number;
  previousMonthSpendPaise: number;
  categoryTotals: { category: string; amountPaise: number }[];
  expenses: { title: string; amountPaise: number; category: string }[];
  budgets: { category: string; monthlyLimitPaise: number }[];
}): FinancialInsight[] {
  const insights: FinancialInsight[] = [];

  if (params.previousMonthSpendPaise > 0) {
    const deltaPct = Math.round(
      ((params.monthlySpendPaise - params.previousMonthSpendPaise) / params.previousMonthSpendPaise) * 100
    );
    if (deltaPct > 15) {
      insights.push({
        id: "trend-up",
        severity: "warning",
        title: `Spending is up ${deltaPct}% vs last month`,
        description: `Your share this month is ${formatINR(params.monthlySpendPaise)} compared to ${formatINR(params.previousMonthSpendPaise)} last month.`,
      });
    } else if (deltaPct < -10) {
      insights.push({
        id: "trend-down",
        severity: "positive",
        title: `Nice! Spending is down ${Math.abs(deltaPct)}%`,
        description: `You saved ${formatINR(params.previousMonthSpendPaise - params.monthlySpendPaise)} compared to last month's shared expenses.`,
      });
    }
  }

  // Budget alerts
  for (const budget of params.budgets) {
    const spent = params.categoryTotals.find((c) => c.category === budget.category)?.amountPaise ?? 0;
    if (budget.monthlyLimitPaise > 0 && spent >= budget.monthlyLimitPaise * 0.8) {
      const pct = Math.round((spent / budget.monthlyLimitPaise) * 100);
      insights.push({
        id: `budget-${budget.category}`,
        severity: pct >= 100 ? "warning" : "info",
        title: `${budget.category} budget at ${pct}%`,
        description: `Spent ${formatINR(spent)} of your ${formatINR(budget.monthlyLimitPaise)} monthly target.`,
      });
    }
  }

  // Unusual spending detection (> 2.2x average expense)
  if (params.expenses.length >= 4) {
    const avg = params.expenses.reduce((s, e) => s + e.amountPaise, 0) / params.expenses.length;
    const spike = params.expenses.find((e) => e.amountPaise > avg * 2.2 && e.amountPaise >= 150_000);
    if (spike) {
      insights.push({
        id: "unusual-spike",
        severity: "info",
        title: `Unusually large expense spotted: ${spike.title}`,
        description: `${formatINR(spike.amountPaise)} in ${spike.category} is more than double your typical transaction size.`,
      });
    }
  }

  if (params.categoryTotals.length > 0) {
    const top = [...params.categoryTotals].sort((a, b) => b.amountPaise - a.amountPaise)[0];
    insights.push({
      id: "top-category",
      severity: "positive",
      title: `Top category: ${top.category}`,
      description: `${top.category} accounts for ${formatINR(top.amountPaise)} of your recent tracked spending.`,
    });
  }

  return insights;
}
