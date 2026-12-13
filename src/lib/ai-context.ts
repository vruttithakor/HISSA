import { prisma } from "./prisma";
import { computeGroupBalances, formatINR, suggestMinimumSettlements } from "./money";
import { EXPENSE_CATEGORIES } from "./constants";

export interface CategoryComparisonRow {
  category: string;
  thisMonthGroupPaise: number;
  lastMonthGroupPaise: number;
  allTimeGroupPaise: number;
  thisMonthMySharePaise: number;
  lastMonthMySharePaise: number;
  deltaPct: number | null;
  deltaPaise: number;
}

export interface BudgetRecommendationRow {
  category: string;
  currentMonthMySharePaise: number;
  avgMonthlyMySharePaise: number;
  configuredLimitPaise: number | null;
  usagePct: number | null;
  suggestedLimitPaise: number;
  status: "OK" | "APPROACHING" | "OVER_BUDGET" | "UNSET";
  tip: string;
}

export interface GroupSettlementPlan {
  groupId: string;
  groupName: string;
  groupType: string;
  totalSpentPaise: number;
  myNetBalancePaise: number;
  balances: {
    userId: string;
    name: string;
    netBalancePaise: number;
    remainingAfterSettlementPaise: number;
  }[];
  suggestions: {
    fromUserId: string;
    fromName: string;
    toUserId: string;
    toName: string;
    amountPaise: number;
    fromRemainingAfterPaise: number;
    toRemainingAfterPaise: number;
  }[];
}

export interface UserAISnapshot {
  user: {
    id: string;
    name: string;
    email: string;
  };
  totals: {
    totalIOwePaise: number;
    totalOwedToMePaise: number;
    netGroupBalancePaise: number;
    totalGroupSpendingAllTimePaise: number;
    groupSpendingThisMonthPaise: number;
    groupSpendingLastMonthPaise: number;
    groupSpendMoMDeltaPaise: number;
    groupSpendMoMDeltaPct: number | null;
    mySpendingThisMonthPaise: number;
    mySpendingLastMonthPaise: number;
    mySpendMoMDeltaPct: number | null;
    personalLentOutstandingPaise: number;
    personalBorrowedOutstandingPaise: number;
    pendingPaymentRequestsCount: number;
    pendingSettlementsTotalPaise: number;
  };
  groups: {
    id: string;
    name: string;
    type: string;
    memberCount: number;
    totalSpentPaise: number;
    thisMonthSpentPaise: number;
    myBalancePaise: number;
  }[];
  monthlyTrend: {
    month: string;
    label: string;
    groupRupees: number;
    myShareRupees: number;
  }[];
  categoryComparison: CategoryComparisonRow[];
  highestCategory: CategoryComparisonRow | null;
  budgetRecommendations: BudgetRecommendationRow[];
  settlementPlans: GroupSettlementPlan[];
  recentExpenses: {
    id: string;
    title: string;
    category: string;
    amountPaise: number;
    mySharePaise: number;
    groupName: string;
    paidBy: string[];
    date: string;
  }[];
  pendingRequests: {
    id: string;
    fromName: string;
    toName: string;
    amountPaise: number;
    reason: string;
    status: string;
  }[];
  upcomingRecurring: {
    title: string;
    groupName: string;
    amountPaise: number;
    nextDueDate: string;
  }[];
  deterministicInsights: {
    id: string;
    severity: "info" | "warning" | "positive";
    title: string;
    description: string;
  }[];
}

/**
 * Builds an authorized, exact-integer financial snapshot for the logged-in user.
 * All numbers come directly from Prisma database records and deterministic accounting functions.
 */
export async function buildUserAISnapshot(userId: string, scopeGroupId?: string): Promise<UserAISnapshot> {
  const userRecord = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  });

  const memberships = await prisma.groupMember.findMany({
    where: {
      userId,
      isActive: true,
      ...(scopeGroupId ? { groupId: scopeGroupId } : {}),
    },
    include: {
      group: {
        include: {
          members: {
            include: {
              user: { select: { id: true, name: true } },
            },
          },
          expenses: {
            include: {
              payers: { include: { user: { select: { id: true, name: true } } } },
              splits: true,
            },
            orderBy: { expenseDate: "desc" },
          },
          settlements: true,
        },
      },
    },
  });

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;

  const monthlyBuckets = new Map<string, { month: string; label: string; groupPaise: number; mySharePaise: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthlyBuckets.set(key, {
      month: key,
      label: d.toLocaleDateString("en-IN", { month: "short" }),
      groupPaise: 0,
      mySharePaise: 0,
    });
  }

  let totalIOwePaise = 0;
  let totalOwedToMePaise = 0;
  let totalGroupSpendingAllTimePaise = 0;
  let groupSpendingThisMonthPaise = 0;
  let groupSpendingLastMonthPaise = 0;
  let mySpendingThisMonthPaise = 0;
  let mySpendingLastMonthPaise = 0;

  const categoryStats = new Map<
    string,
    {
      thisMonthGroup: number;
      lastMonthGroup: number;
      allTimeGroup: number;
      thisMonthMy: number;
      lastMonthMy: number;
      monthsSeen: Set<string>;
      allTimeMy: number;
    }
  >();

  const recentExpenses: UserAISnapshot["recentExpenses"] = [];
  const settlementPlans: GroupSettlementPlan[] = [];
  const groupsSummary: UserAISnapshot["groups"] = [];

  for (const { group } of memberships) {
    const memberIds = group.members.map((m) => m.userId);
    const memberNameMap = new Map(group.members.map((m) => [m.userId, m.user.name]));
    const balances = computeGroupBalances(memberIds, group.expenses, group.settlements);
    const myBal = balances.find((b) => b.userId === userId)?.netBalancePaise ?? 0;

    if (myBal < 0) totalIOwePaise += Math.abs(myBal);
    if (myBal > 0) totalOwedToMePaise += myBal;

    const suggestions = suggestMinimumSettlements(balances);
    const runningMap = new Map(balances.map((b) => [b.userId, b.netBalancePaise]));

    const enrichedSuggestions = suggestions.map((s) => {
      const fromAfter = (runningMap.get(s.fromUserId) ?? 0) + s.amountPaise;
      const toAfter = (runningMap.get(s.toUserId) ?? 0) - s.amountPaise;
      runningMap.set(s.fromUserId, fromAfter);
      runningMap.set(s.toUserId, toAfter);
      return {
        fromUserId: s.fromUserId,
        fromName: memberNameMap.get(s.fromUserId) ?? "Member",
        toUserId: s.toUserId,
        toName: memberNameMap.get(s.toUserId) ?? "Member",
        amountPaise: s.amountPaise,
        fromRemainingAfterPaise: fromAfter,
        toRemainingAfterPaise: toAfter,
      };
    });

    let groupAllTime = 0;
    let groupThisMonth = 0;

    for (const exp of group.expenses) {
      if (exp.status !== "ACTIVE" && exp.status !== "DISPUTED") continue;
      groupAllTime += exp.amountPaise;
      totalGroupSpendingAllTimePaise += exp.amountPaise;

      const d = new Date(exp.expenseDate);
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const myShare = exp.splits.find((s) => s.userId === userId)?.owedPaise ?? 0;

      if (mKey === currentMonthKey) {
        groupThisMonth += exp.amountPaise;
        groupSpendingThisMonthPaise += exp.amountPaise;
        mySpendingThisMonthPaise += myShare;
      } else if (mKey === prevMonthKey) {
        groupSpendingLastMonthPaise += exp.amountPaise;
        mySpendingLastMonthPaise += myShare;
      }

      const bucket = monthlyBuckets.get(mKey);
      if (bucket) {
        bucket.groupPaise += exp.amountPaise;
        bucket.mySharePaise += myShare;
      }

      const catEntry = categoryStats.get(exp.category) ?? {
        thisMonthGroup: 0,
        lastMonthGroup: 0,
        allTimeGroup: 0,
        thisMonthMy: 0,
        lastMonthMy: 0,
        monthsSeen: new Set<string>(),
        allTimeMy: 0,
      };
      catEntry.allTimeGroup += exp.amountPaise;
      catEntry.allTimeMy += myShare;
      catEntry.monthsSeen.add(mKey);
      if (mKey === currentMonthKey) {
        catEntry.thisMonthGroup += exp.amountPaise;
        catEntry.thisMonthMy += myShare;
      } else if (mKey === prevMonthKey) {
        catEntry.lastMonthGroup += exp.amountPaise;
        catEntry.lastMonthMy += myShare;
      }
      categoryStats.set(exp.category, catEntry);

      recentExpenses.push({
        id: exp.id,
        title: exp.title,
        category: exp.category,
        amountPaise: exp.amountPaise,
        mySharePaise: myShare,
        groupName: group.name,
        paidBy: exp.payers.map((p) => p.user.name),
        date: d.toISOString().slice(0, 10),
      });
    }

    groupsSummary.push({
      id: group.id,
      name: group.name,
      type: group.type,
      memberCount: group.members.filter((m) => m.isActive).length,
      totalSpentPaise: groupAllTime,
      thisMonthSpentPaise: groupThisMonth,
      myBalancePaise: myBal,
    });

    settlementPlans.push({
      groupId: group.id,
      groupName: group.name,
      groupType: group.type,
      totalSpentPaise: groupAllTime,
      myNetBalancePaise: myBal,
      balances: balances.map((b) => ({
        userId: b.userId,
        name: memberNameMap.get(b.userId) ?? "Member",
        netBalancePaise: b.netBalancePaise,
        remainingAfterSettlementPaise: runningMap.get(b.userId) ?? 0,
      })),
      suggestions: enrichedSuggestions,
    });
  }

  recentExpenses.sort((a, b) => b.date.localeCompare(a.date));

  const categoryComparison: CategoryComparisonRow[] = Array.from(categoryStats.entries())
    .map(([category, st]) => {
      const deltaPaise = st.thisMonthGroup - st.lastMonthGroup;
      const deltaPct =
        st.lastMonthGroup > 0 ? Math.round((deltaPaise / st.lastMonthGroup) * 100) : null;
      return {
        category,
        thisMonthGroupPaise: st.thisMonthGroup,
        lastMonthGroupPaise: st.lastMonthGroup,
        allTimeGroupPaise: st.allTimeGroup,
        thisMonthMySharePaise: st.thisMonthMy,
        lastMonthMySharePaise: st.lastMonthMy,
        deltaPct,
        deltaPaise,
      };
    })
    .sort((a, b) => b.allTimeGroupPaise - a.allTimeGroupPaise);

  const highestCategory = categoryComparison[0] ?? null;

  const budgets = await prisma.budget.findMany({ where: { userId } });
  const budgetMap = new Map(budgets.map((b) => [b.category, b.monthlyLimitPaise]));

  const relevantCategories = Array.from(
    new Set([
      ...categoryComparison.map((c) => c.category),
      ...budgets.map((b) => b.category),
      "Food & Dining",
      "Groceries",
      "Rent & Utilities",
      "Transport",
    ])
  ).filter((c) => EXPENSE_CATEGORIES.includes(c as (typeof EXPENSE_CATEGORIES)[number]));

  const budgetRecommendations: BudgetRecommendationRow[] = relevantCategories
    .map((category) => {
      const st = categoryStats.get(category);
      const currentMonthMy = st?.thisMonthMy ?? 0;
      const monthsCount = Math.max(1, st?.monthsSeen.size ?? 1);
      const avgMonthlyMy = st ? Math.round(st.allTimeMy / monthsCount) : 0;
      const configuredLimit = budgetMap.get(category) ?? null;
      const usagePct =
        configuredLimit && configuredLimit > 0
          ? Math.round((currentMonthMy / configuredLimit) * 100)
          : null;

      // Suggest 10% buffer over historical average rounded to nearest ₹100 (10_000 paise), min ₹1,000
      const baseline = Math.max(currentMonthMy, avgMonthlyMy, 100_000);
      const suggestedLimitPaise = Math.max(100_000, Math.ceil((baseline * 1.1) / 10_000) * 10_000);

      let status: BudgetRecommendationRow["status"] = "UNSET";
      if (usagePct !== null) {
        if (usagePct >= 100) status = "OVER_BUDGET";
        else if (usagePct >= 80) status = "APPROACHING";
        else status = "OK";
      }

      let tip = `Keep ${category} predictable with a monthly target of ${formatINR(suggestedLimitPaise)}.`;
      if (status === "OVER_BUDGET") {
        tip = `${category} exceeded its limit by ${formatINR(currentMonthMy - (configuredLimit ?? 0))}. Review split items or pause discretionary purchases.`;
      } else if (status === "APPROACHING") {
        tip = `You've used ${usagePct}% of your ${category} budget. Only ${formatINR(Math.max(0, (configuredLimit ?? 0) - currentMonthMy))} remains for this month.`;
      } else if (st && st.lastMonthGroup > 0 && st.thisMonthGroup > st.lastMonthGroup * 1.15) {
        tip = `Group ${category} rose this month—try batching orders or pooling groceries into your Common Fund.`;
      }

      return {
        category,
        currentMonthMySharePaise: currentMonthMy,
        avgMonthlyMySharePaise: avgMonthlyMy,
        configuredLimitPaise: configuredLimit,
        usagePct,
        suggestedLimitPaise,
        status,
        tip,
      };
    })
    .filter((b) => b.currentMonthMySharePaise > 0 || b.avgMonthlyMySharePaise > 0 || b.configuredLimitPaise !== null)
    .sort((a, b) => b.currentMonthMySharePaise - a.currentMonthMySharePaise);

  // Payment requests & loans & recurring
  const paymentRequests = await prisma.paymentRequest.findMany({
    where: {
      OR: [{ fromUserId: userId }, { toUserId: userId }],
      status: { in: ["PENDING", "ACCEPTED", "PAYMENT_REPORTED", "DISPUTED"] },
    },
    include: {
      fromUser: { select: { name: true } },
      toUser: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const personalLoans = await prisma.personalLoan.findMany({
    where: {
      OR: [{ lenderId: userId }, { borrowerId: userId }],
      status: { in: ["PENDING_CONFIRMATION", "ACTIVE", "PARTIALLY_REPAID", "DISPUTED"] },
    },
    include: { repayments: true },
  });

  let personalLentOutstandingPaise = 0;
  let personalBorrowedOutstandingPaise = 0;
  for (const loan of personalLoans) {
    const repaid = loan.repayments.reduce((s, r) => s + r.amountPaise, 0);
    const out = Math.max(0, loan.amountPaise - repaid);
    if (loan.lenderId === userId) personalLentOutstandingPaise += out;
    else personalBorrowedOutstandingPaise += out;
  }

  const groupIds = memberships.map((m) => m.group.id);
  const recurring = await prisma.recurringExpense.findMany({
    where: { groupId: { in: groupIds }, isActive: true },
    include: { group: { select: { name: true } } },
    orderBy: { nextDueDate: "asc" },
    take: 6,
  });

  const pendingSettlementsTotalPaise = settlementPlans.reduce(
    (sum, p) => sum + p.suggestions.reduce((s2, x) => s2 + x.amountPaise, 0),
    0
  );

  const groupSpendMoMDeltaPaise = groupSpendingThisMonthPaise - groupSpendingLastMonthPaise;
  const groupSpendMoMDeltaPct =
    groupSpendingLastMonthPaise > 0
      ? Math.round((groupSpendMoMDeltaPaise / groupSpendingLastMonthPaise) * 100)
      : null;
  const mySpendMoMDeltaPct =
    mySpendingLastMonthPaise > 0
      ? Math.round(((mySpendingThisMonthPaise - mySpendingLastMonthPaise) / mySpendingLastMonthPaise) * 100)
      : null;

  // Build exact DB-backed insights
  const deterministicInsights: UserAISnapshot["deterministicInsights"] = [];

  if (groupSpendingLastMonthPaise > 0 && groupSpendMoMDeltaPaise !== 0) {
    deterministicInsights.push({
      id: "group-mom",
      severity: groupSpendMoMDeltaPaise > 0 ? "warning" : "positive",
      title:
        groupSpendMoMDeltaPaise > 0
          ? `Group spending increased by ${formatINR(groupSpendMoMDeltaPaise)} this month`
          : `Group spending decreased by ${formatINR(Math.abs(groupSpendMoMDeltaPaise))} this month`,
      description: `Your groups spent ${formatINR(groupSpendingThisMonthPaise)} this month vs ${formatINR(groupSpendingLastMonthPaise)} last month.`,
    });
  }

  if (highestCategory) {
    deterministicInsights.push({
      id: "highest-category",
      severity: "info",
      title: `${highestCategory.category} is your highest spending category`,
      description: `Accounts for ${formatINR(highestCategory.allTimeGroupPaise)} across your shared groups (${formatINR(highestCategory.thisMonthGroupPaise)} this month).`,
    });
  }

  for (const cat of categoryComparison) {
    if (cat.deltaPct !== null && cat.deltaPct >= 15) {
      deterministicInsights.push({
        id: `cat-spike-${cat.category}`,
        severity: "warning",
        title: `${cat.category} increased by ${cat.deltaPct}% vs last month`,
        description: `Rose from ${formatINR(cat.lastMonthGroupPaise)} to ${formatINR(cat.thisMonthGroupPaise)}.`,
      });
    }
  }

  for (const b of budgetRecommendations) {
    if (b.status === "OVER_BUDGET" || b.status === "APPROACHING") {
      deterministicInsights.push({
        id: `budget-alert-${b.category}`,
        severity: "warning",
        title: `${b.category} is at ${b.usagePct}% of monthly budget`,
        description: b.tip,
      });
    }
  }

  return {
    user: userRecord,
    totals: {
      totalIOwePaise,
      totalOwedToMePaise,
      netGroupBalancePaise: totalOwedToMePaise - totalIOwePaise,
      totalGroupSpendingAllTimePaise,
      groupSpendingThisMonthPaise,
      groupSpendingLastMonthPaise,
      groupSpendMoMDeltaPaise,
      groupSpendMoMDeltaPct,
      mySpendingThisMonthPaise,
      mySpendingLastMonthPaise,
      mySpendMoMDeltaPct,
      personalLentOutstandingPaise,
      personalBorrowedOutstandingPaise,
      pendingPaymentRequestsCount: paymentRequests.length,
      pendingSettlementsTotalPaise,
    },
    groups: groupsSummary,
    monthlyTrend: Array.from(monthlyBuckets.values()).map((b) => ({
      month: b.month,
      label: b.label,
      groupRupees: Math.round(b.groupPaise / 100),
      myShareRupees: Math.round(b.mySharePaise / 100),
    })),
    categoryComparison,
    highestCategory,
    budgetRecommendations,
    settlementPlans,
    recentExpenses: recentExpenses.slice(0, 25),
    pendingRequests: paymentRequests.map((r) => ({
      id: r.id,
      fromName: r.fromUser.name,
      toName: r.toUser.name,
      amountPaise: r.amountPaise,
      reason: r.reason,
      status: r.status,
    })),
    upcomingRecurring: recurring.map((r) => ({
      title: r.title,
      groupName: r.group.name,
      amountPaise: r.amountPaise,
      nextDueDate: r.nextDueDate.toISOString().slice(0, 10),
    })),
    deterministicInsights,
  };
}
