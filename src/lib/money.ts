import { CURRENCIES } from "./constants";

/**
 * Converts a decimal rupee string or number (e.g. "199.50" or 199.5) into exact integer paise.
 * Uses string splitting instead of floating-point multiplication to avoid IEEE-754 precision errors.
 */
export function toPaise(input: number | string): number {
  if (typeof input === "number") {
    if (!Number.isFinite(input)) throw new Error("Invalid monetary amount");
    return toPaise(input.toFixed(2));
  }
  const cleaned = input.trim().replace(/[₹$,\s]/g, "");
  if (!cleaned) throw new Error("Amount is required");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    throw new Error(`Invalid monetary format: "${input}"`);
  }
  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  const [wholePart, fracPart = ""] = unsigned.split(".");
  const paddedFrac = (fracPart + "00").slice(0, 2);
  const thirdDigit = fracPart.length > 2 ? Number(fracPart[2]) : 0;
  let paise = Number(wholePart) * 100 + Number(paddedFrac);
  if (thirdDigit >= 5) paise += 1;
  return negative ? -paise : paise;
}

/**
 * Formats integer paise to INR string, e.g. 125050 -> "₹1,250.50", 100000 -> "₹1,000".
 */
export function formatINR(paise: number, options?: { showDecimalsAlways?: boolean; showSign?: boolean }): string {
  const safePaise = Math.round(paise);
  const abs = Math.abs(safePaise);
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  const hasDecimals = rem !== 0 || options?.showDecimalsAlways;
  const formattedNumber = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(rupees + rem / 100);

  if (safePaise < 0) return `-₹${formattedNumber}`;
  if (options?.showSign && safePaise > 0) return `+₹${formattedNumber}`;
  return `₹${formattedNumber}`;
}

export function formatCurrencyMinor(minorUnits: number, currencyCode = "INR"): string {
  if (currencyCode === "INR") return formatINR(minorUnits);
  const currency = CURRENCIES.find((c) => c.code === currencyCode);
  const symbol = currency?.symbol ?? `${currencyCode} `;
  const abs = Math.abs(Math.round(minorUnits));
  const whole = Math.floor(abs / 100);
  const rem = abs % 100;
  const formatted = `${whole.toLocaleString("en-US")}${rem ? `.${String(rem).padStart(2, "0")}` : ""}`;
  return minorUnits < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

/**
 * Converts an amount in foreign currency minor units to INR paise using integer micro-rates.
 * rateToInrMicro = 1_000_000 means 1.000000 unit = 1 INR.
 */
export function convertMinorToInrPaise(minorUnits: number, rateToInrMicro: number): number {
  if (!Number.isInteger(minorUnits) || minorUnits < 0) {
    throw new Error("Foreign amount must be a non-negative integer");
  }
  if (!Number.isInteger(rateToInrMicro) || rateToInrMicro <= 0) {
    throw new Error("Exchange rate must be positive");
  }
  // Using BigInt avoids overflow on large amounts * micro-rates
  const result = (BigInt(minorUnits) * BigInt(rateToInrMicro) + BigInt(500_000)) / BigInt(1_000_000);
  return Number(result);
}

export type SplitMethod = "EQUAL" | "UNEQUAL" | "PERCENTAGE" | "EXACT" | "SHARES" | "SELECTED";

export interface SplitParticipantInput {
  userId: string;
  isAbsent?: boolean;
  exactPaise?: number;
  percentageBps?: number; // 10000 = 100.00%
  shareWeight?: number; // positive integer, e.g. 1, 2, or 15 days
}

export interface ComputedSplit {
  userId: string;
  owedPaise: number;
}

/**
 * Apportions `totalPaise` proportionally across non-negative integer `weights` using Hamilton's
 * largest-remainder method. Guarantees exact integer results summing to `totalPaise`.
 */
export function allocateByWeights(
  totalPaise: number,
  items: { userId: string; weight: number }[]
): ComputedSplit[] {
  if (!Number.isInteger(totalPaise) || totalPaise < 0) {
    throw new Error("Total amount must be a non-negative integer in paise");
  }
  const active = items.filter((item) => item.weight > 0);
  if (active.length === 0) {
    throw new Error("At least one participant with positive weight is required");
  }
  const totalWeight = active.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight <= 0) {
    throw new Error("Total weight must be greater than zero");
  }

  const shares = active.map((item, idx) => {
    const numerator = BigInt(totalPaise) * BigInt(item.weight);
    const base = Number(numerator / BigInt(totalWeight));
    const remainder = Number(numerator % BigInt(totalWeight));
    return { userId: item.userId, base, remainder, idx };
  });

  const allocated = shares.reduce((sum, s) => sum + s.base, 0);
  let remaining = totalPaise - allocated;

  // Deterministic tie-breaking: highest remainder first, then original order
  const order = [...shares].sort((a, b) => {
    if (b.remainder !== a.remainder) return b.remainder - a.remainder;
    return a.idx - b.idx;
  });

  const extraMap = new Map<string, number>();
  for (let i = 0; i < order.length && remaining > 0; i++) {
    extraMap.set(order[i].userId, (extraMap.get(order[i].userId) ?? 0) + 1);
    remaining -= 1;
  }

  return items.map((item) => {
    if (item.weight <= 0) return { userId: item.userId, owedPaise: 0 };
    const found = shares.find((s) => s.userId === item.userId)!;
    return {
      userId: item.userId,
      owedPaise: found.base + (extraMap.get(item.userId) ?? 0),
    };
  });
}

/**
 * Computes and validates splits for all 6 split methods.
 * Guarantees sum(owedPaise) === totalPaise and no negative splits.
 */
export function calculateExpenseSplits(
  totalPaise: number,
  method: SplitMethod,
  participants: SplitParticipantInput[]
): ComputedSplit[] {
  if (!Number.isInteger(totalPaise) || totalPaise <= 0) {
    throw new Error("Expense amount must be greater than ₹0");
  }
  const active = participants.filter((p) => !p.isAbsent);
  if (active.length === 0) {
    throw new Error("Select at least one active participant for the split");
  }

  switch (method) {
    case "EQUAL":
    case "SELECTED": {
      return allocateByWeights(
        totalPaise,
        active.map((p) => ({ userId: p.userId, weight: 1 }))
      );
    }

    case "SHARES": {
      const weighted = active.map((p) => {
        const w = Math.round(p.shareWeight ?? 1);
        if (!Number.isInteger(w) || w < 0) {
          throw new Error("Share weights must be non-negative integers");
        }
        return { userId: p.userId, weight: w };
      });
      if (weighted.every((w) => w.weight === 0)) {
        throw new Error("At least one participant must have a share weight > 0");
      }
      return allocateByWeights(totalPaise, weighted);
    }

    case "PERCENTAGE": {
      const bpsItems = active.map((p) => {
        const bps = Math.round(p.percentageBps ?? 0);
        if (bps < 0) throw new Error("Percentages cannot be negative");
        return { userId: p.userId, weight: bps };
      });
      const sumBps = bpsItems.reduce((acc, item) => acc + item.weight, 0);
      if (sumBps !== 10_000) {
        throw new Error(
          `Percentages must add up to 100.00% (currently ${(sumBps / 100).toFixed(2)}%)`
        );
      }
      return allocateByWeights(totalPaise, bpsItems);
    }

    case "EXACT":
    case "UNEQUAL": {
      const splits = active.map((p) => {
        const owed = Math.round(p.exactPaise ?? 0);
        if (!Number.isInteger(owed) || owed < 0) {
          throw new Error("Split amounts cannot be negative");
        }
        return { userId: p.userId, owedPaise: owed };
      });
      const sum = splits.reduce((acc, s) => acc + s.owedPaise, 0);
      if (sum !== totalPaise) {
        throw new Error(
          `Split total (${formatINR(sum)}) must equal the expense amount (${formatINR(totalPaise)})`
        );
      }
      return splits;
    }

    default:
      throw new Error(`Unsupported split method: ${method}`);
  }
}

export interface LedgerExpense {
  status: string;
  payers: { userId: string; paidPaise: number }[];
  splits: { userId: string; owedPaise: number }[];
}

export interface LedgerSettlement {
  status: string;
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
}

export interface MemberBalance {
  userId: string;
  totalPaidPaise: number;
  totalOwedPaise: number;
  settlementsPaidPaise: number;
  settlementsReceivedPaise: number;
  netBalancePaise: number; // + receivable, - payable
}

/**
 * Computes exact net balances for every member from historical expenses and confirmed settlements.
 * Always preserves zero-sum accounting across the group.
 */
export function computeGroupBalances(
  memberIds: string[],
  expenses: LedgerExpense[],
  settlements: LedgerSettlement[]
): MemberBalance[] {
  const map = new Map<string, MemberBalance>();
  const ensure = (userId: string) => {
    let entry = map.get(userId);
    if (!entry) {
      entry = {
        userId,
        totalPaidPaise: 0,
        totalOwedPaise: 0,
        settlementsPaidPaise: 0,
        settlementsReceivedPaise: 0,
        netBalancePaise: 0,
      };
      map.set(userId, entry);
    }
    return entry;
  };

  for (const id of memberIds) ensure(id);

  for (const exp of expenses) {
    if (exp.status !== "ACTIVE" && exp.status !== "DISPUTED") continue;
    for (const payer of exp.payers) {
      const m = ensure(payer.userId);
      m.totalPaidPaise += payer.paidPaise;
      m.netBalancePaise += payer.paidPaise;
    }
    for (const split of exp.splits) {
      const m = ensure(split.userId);
      m.totalOwedPaise += split.owedPaise;
      m.netBalancePaise -= split.owedPaise;
    }
  }

  for (const st of settlements) {
    if (st.status !== "CONFIRMED") continue;
    const from = ensure(st.fromUserId);
    const to = ensure(st.toUserId);
    from.settlementsPaidPaise += st.amountPaise;
    from.netBalancePaise += st.amountPaise;
    to.settlementsReceivedPaise += st.amountPaise;
    to.netBalancePaise -= st.amountPaise;
  }

  return Array.from(map.values());
}

export interface SuggestedSettlement {
  fromUserId: string;
  toUserId: string;
  amountPaise: number;
}

/**
 * Minimizes settlement transactions by first matching exact opposing pairs and then greedily
 * matching the largest debtor with the largest creditor.
 */
export function suggestMinimumSettlements(balances: { userId: string; netBalancePaise: number }[]): SuggestedSettlement[] {
  const creditors = balances
    .filter((b) => b.netBalancePaise > 0)
    .map((b) => ({ userId: b.userId, amount: b.netBalancePaise }));
  const debtors = balances
    .filter((b) => b.netBalancePaise < 0)
    .map((b) => ({ userId: b.userId, amount: -b.netBalancePaise }));

  const suggestions: SuggestedSettlement[] = [];

  // Pass 1: Cancel exact opposing balances (reduces transactions cleanly)
  for (const d of debtors) {
    if (d.amount === 0) continue;
    const exactCreditor = creditors.find((c) => c.amount === d.amount);
    if (exactCreditor) {
      suggestions.push({
        fromUserId: d.userId,
        toUserId: exactCreditor.userId,
        amountPaise: d.amount,
      });
      exactCreditor.amount = 0;
      d.amount = 0;
    }
  }

  // Pass 2: Greedy largest-creditor vs largest-debtor matching
  const remCreditors = creditors.filter((c) => c.amount > 0);
  const remDebtors = debtors.filter((d) => d.amount > 0);

  while (remCreditors.length > 0 && remDebtors.length > 0) {
    remCreditors.sort((a, b) => b.amount - a.amount);
    remDebtors.sort((a, b) => b.amount - a.amount);

    const creditor = remCreditors[0];
    const debtor = remDebtors[0];
    const transfer = Math.min(creditor.amount, debtor.amount);

    if (transfer > 0) {
      suggestions.push({
        fromUserId: debtor.userId,
        toUserId: creditor.userId,
        amountPaise: transfer,
      });
    }

    creditor.amount -= transfer;
    debtor.amount -= transfer;

    if (creditor.amount === 0) remCreditors.shift();
    if (debtor.amount === 0) remDebtors.shift();
  }

  return suggestions;
}
