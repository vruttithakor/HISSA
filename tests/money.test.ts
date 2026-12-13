import { describe, expect, it } from "vitest";
import {
  calculateExpenseSplits,
  computeGroupBalances,
  convertMinorToInrPaise,
  formatINR,
  suggestMinimumSettlements,
  toPaise,
} from "@/lib/money";
import { autoCategorizeExpense, findPotentialDuplicates, parseReceiptText, parseVoiceExpenseText } from "@/lib/smart";

describe("Financial precision & paise conversion", () => {
  it("converts decimal rupee strings without floating-point errors", () => {
    expect(toPaise("19.99")).toBe(1999);
    expect(toPaise("1,250.50")).toBe(125050);
    expect(toPaise("₹100")).toBe(10000);
    expect(toPaise(249.99)).toBe(24999);
  });

  it("formats INR cleanly", () => {
    expect(formatINR(100000)).toBe("₹1,000");
    expect(formatINR(125050)).toBe("₹1,250.50");
    expect(formatINR(-40000)).toBe("-₹400");
  });

  it("converts foreign currency minor units safely", () => {
    // 100 USD ($100.00 = 10000 minor) at 84.50 INR = ₹8,450 (845000 paise)
    expect(convertMinorToInrPaise(10000, 84_500_000)).toBe(845000);
  });
});

describe("6 Expense split methods", () => {
  it("splits ₹1,000 equally across 5 people", () => {
    const splits = calculateExpenseSplits(100_000, "EQUAL", [
      { userId: "u1" },
      { userId: "u2" },
      { userId: "u3" },
      { userId: "u4" },
      { userId: "u5" },
    ]);
    expect(splits.every((s) => s.owedPaise === 20_000)).toBe(true);
    expect(splits.reduce((s, x) => s + x.owedPaise, 0)).toBe(100_000);
  });

  it("distributes odd remainder paise deterministically on ₹100 / 3 people", () => {
    const splits = calculateExpenseSplits(10_000, "EQUAL", [
      { userId: "u1" },
      { userId: "u2" },
      { userId: "u3" },
    ]);
    expect(splits.map((s) => s.owedPaise)).toEqual([3334, 3333, 3333]);
    expect(splits.reduce((s, x) => s + x.owedPaise, 0)).toBe(10_000);
  });

  it("validates unequal/exact splits and rejects mismatches", () => {
    const ok = calculateExpenseSplits(100_000, "UNEQUAL", [
      { userId: "u1", exactPaise: 50_000 },
      { userId: "u2", exactPaise: 20_000 },
      { userId: "u3", exactPaise: 20_000 },
      { userId: "u4", exactPaise: 10_000 },
    ]);
    expect(ok.reduce((s, x) => s + x.owedPaise, 0)).toBe(100_000);

    expect(() =>
      calculateExpenseSplits(100_000, "EXACT", [
        { userId: "u1", exactPaise: 50_000 },
        { userId: "u2", exactPaise: 40_000 },
      ])
    ).toThrow();
  });

  it("validates percentage splits summing to 100%", () => {
    const ok = calculateExpenseSplits(100_000, "PERCENTAGE", [
      { userId: "u1", percentageBps: 5000 },
      { userId: "u2", percentageBps: 3000 },
      { userId: "u3", percentageBps: 2000 },
    ]);
    expect(ok.map((s) => s.owedPaise)).toEqual([50_000, 30_000, 20_000]);

    expect(() =>
      calculateExpenseSplits(100_000, "PERCENTAGE", [
        { userId: "u1", percentageBps: 5000 },
        { userId: "u2", percentageBps: 4000 },
      ])
    ).toThrow();
  });

  it("supports pro-rata share / day weights (e.g. mid-month joiner)", () => {
    const splits = calculateExpenseSplits(90_000, "SHARES", [
      { userId: "full1", shareWeight: 30 },
      { userId: "half", shareWeight: 15 },
    ]);
    expect(splits.find((s) => s.userId === "full1")?.owedPaise).toBe(60_000);
    expect(splits.find((s) => s.userId === "half")?.owedPaise).toBe(30_000);
  });
});

describe("Group balance & minimum settlement engine", () => {
  it("matches the prompt's exact Neev/Rahul/Jay/Meet scenario", () => {
    // Neev +900, Rahul -400, Jay -300, Meet -200
    const suggestions = suggestMinimumSettlements([
      { userId: "neev", netBalancePaise: 90_000 },
      { userId: "rahul", netBalancePaise: -40_000 },
      { userId: "jay", netBalancePaise: -30_000 },
      { userId: "meet", netBalancePaise: -20_000 },
    ]);
    expect(suggestions).toHaveLength(3);
    expect(suggestions).toContainEqual({ fromUserId: "rahul", toUserId: "neev", amountPaise: 40_000 });
    expect(suggestions).toContainEqual({ fromUserId: "jay", toUserId: "neev", amountPaise: 30_000 });
    expect(suggestions).toContainEqual({ fromUserId: "meet", toUserId: "neev", amountPaise: 20_000 });
  });

  it("preserves zero-sum balances across multi-payer expenses, cancelled expenses, and settlements", () => {
    const balances = computeGroupBalances(
      ["u1", "u2", "u3"],
      [
        {
          status: "ACTIVE",
          payers: [
            { userId: "u1", paidPaise: 60_000 },
            { userId: "u2", paidPaise: 30_000 },
          ],
          splits: [
            { userId: "u1", owedPaise: 30_000 },
            { userId: "u2", owedPaise: 30_000 },
            { userId: "u3", owedPaise: 30_000 },
          ],
        },
        {
          status: "CANCELLED",
          payers: [{ userId: "u3", paidPaise: 50_000 }],
          splits: [
            { userId: "u1", owedPaise: 25_000 },
            { userId: "u3", owedPaise: 25_000 },
          ],
        },
      ],
      [{ status: "CONFIRMED", fromUserId: "u3", toUserId: "u1", amountPaise: 10_000 }]
    );

    const sum = balances.reduce((acc, b) => acc + b.netBalancePaise, 0);
    expect(sum).toBe(0);
    expect(balances.find((b) => b.userId === "u1")?.netBalancePaise).toBe(20_000);
    expect(balances.find((b) => b.userId === "u2")?.netBalancePaise).toBe(0);
    expect(balances.find((b) => b.userId === "u3")?.netBalancePaise).toBe(-20_000);
  });
});

describe("Smart automation helpers", () => {
  it("auto-categorizes expenses from title keywords", () => {
    expect(autoCategorizeExpense("Swiggy Biryani Night")).toBe("Food & Dining");
    expect(autoCategorizeExpense("ACT Fibernet Wi-Fi")).toBe("Rent & Utilities");
    expect(autoCategorizeExpense("Uber to Airport")).toBe("Transport");
  });

  it("parses natural-language / voice expense entry including participant counts", () => {
    const parsed = parseVoiceExpenseText("Paid 640 for dinner with Rahul and Jay on UPI", [
      "Neev Patel",
      "Rahul Sharma",
      "Jay Verma",
    ]);
    expect(parsed.amountPaise).toBe(64_000);
    expect(parsed.paymentMethod).toBe("UPI");
    expect(parsed.category).toBe("Food & Dining");
    expect(parsed.mentionedNames).toEqual(["Rahul Sharma", "Jay Verma"]);

    const dinnerFour = parseVoiceExpenseText("I paid ₹2000 for dinner for four friends.", []);
    expect(dinnerFour.amountPaise).toBe(200_000);
    expect(dinnerFour.category).toBe("Food & Dining");
    expect(dinnerFour.participantCount).toBe(4);
    expect(dinnerFour.suggestedSplitMethod).toBe("EQUAL");
  });

  it("extracts merchant and total from receipt text", () => {
    const parsed = parseReceiptText("MEGHANA FOODS KORAMANGALA\nBiryani x2 680.00\nGrand Total ₹748.50");
    expect(parsed.merchant).toBe("MEGHANA FOODS KORAMANGALA");
    expect(parsed.amountPaise).toBe(74_850);
  });

  it("detects duplicate expenses within 48h", () => {
    const now = new Date();
    const dupes = findPotentialDuplicates(50_000, "Wi-Fi Bill", now, [
      { id: "e1", title: "Wi-Fi Bill", amountPaise: 50_000, expenseDate: now },
    ]);
    expect(dupes).toHaveLength(1);
  });
});
