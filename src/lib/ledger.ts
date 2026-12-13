import { prisma } from "./prisma";
import { computeGroupBalances, suggestMinimumSettlements } from "./money";
import { generateInsights } from "./smart";

export async function getGroupLedger(groupId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              avatarColor: true,
              phone: true,
              profile: {
                select: {
                  upiId: true,
                  privacyShowPhone: true,
                },
              },
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
      expenses: {
        include: {
          payers: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
          participants: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
          splits: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
          receipts: true,
          createdBy: { select: { id: true, name: true } },
        },
        orderBy: { expenseDate: "desc" },
      },
      settlements: {
        include: {
          fromUser: { select: { id: true, name: true, avatarColor: true } },
          toUser: { select: { id: true, name: true, avatarColor: true } },
        },
        orderBy: { settledAt: "desc" },
      },
      funds: {
        include: {
          contributions: {
            include: { user: { select: { id: true, name: true, avatarColor: true } } },
            orderBy: { createdAt: "desc" },
          },
          transactions: {
            include: { requestedBy: { select: { id: true, name: true } } },
            orderBy: { createdAt: "desc" },
          },
        },
      },
      recurringExpenses: {
        include: {
          paidBy: { select: { id: true, name: true } },
        },
        orderBy: { nextDueDate: "asc" },
      },
      activityLogs: {
        include: {
          actor: { select: { id: true, name: true, avatarColor: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 40,
      },
      disputes: {
        include: {
          raisedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!group) return null;

  const memberIds = group.members.map((m) => m.userId);
  const balances = computeGroupBalances(memberIds, group.expenses, group.settlements);
  const suggestions = suggestMinimumSettlements(balances);

  const memberMap = new Map(group.members.map((m) => [m.userId, m.user]));

  const enrichedBalances = balances.map((b) => ({
    ...b,
    user: memberMap.get(b.userId) ?? {
      id: b.userId,
      name: "Former Member",
      email: "",
      avatarColor: "#64748B",
      phone: null,
      profile: null,
    },
  }));

  const enrichedSuggestions = suggestions.map((s) => ({
    ...s,
    fromUser: memberMap.get(s.fromUserId)!,
    toUser: memberMap.get(s.toUserId)!,
  }));

  const totalSpentPaise = group.expenses
    .filter((e) => e.status === "ACTIVE" || e.status === "DISPUTED")
    .reduce((sum, e) => sum + e.amountPaise, 0);

  return {
    group,
    balances: enrichedBalances,
    suggestions: enrichedSuggestions,
    totalSpentPaise,
    zeroSumCheckPaise: balances.reduce((sum, b) => sum + b.netBalancePaise, 0),
  };
}

export async function getUserDashboardData(userId: string) {
  const memberships = await prisma.groupMember.findMany({
    where: { userId, isActive: true },
    include: {
      group: {
        include: {
          members: {
            where: { isActive: true },
            include: {
              user: { select: { id: true, name: true, avatarColor: true, email: true } },
            },
          },
          expenses: {
            include: {
              payers: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
              splits: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
            },
            orderBy: { expenseDate: "desc" },
          },
          settlements: true,
          funds: {
            include: {
              contributions: true,
            },
          },
          recurringExpenses: {
            where: { isActive: true },
          },
        },
      },
    },
  });

  let totalIOwePaise = 0;
  let totalOwedToMePaise = 0;
  let totalGroupSpendingPaise = 0;

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, "0")}`;

  let myMonthlySpendingPaise = 0;
  let prevMonthSpendingPaise = 0;

  const monthlyBuckets = new Map<string, { month: string; label: string; groupPaise: number; mySharePaise: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short" });
    monthlyBuckets.set(key, { month: key, label, groupPaise: 0, mySharePaise: 0 });
  }

  const categoryMap = new Map<string, number>();
  const recentTransactions: {
    id: string;
    title: string;
    amountPaise: number;
    mySharePaise: number;
    category: string;
    paymentMethod: string;
    expenseDate: Date;
    groupId: string;
    groupName: string;
    paidByNames: string[];
    status: string;
  }[] = [];

  const groupSummaries = memberships.map(({ group }) => {
    const memberIds = group.members.map((m) => m.userId);
    const balances = computeGroupBalances(memberIds, group.expenses, group.settlements);
    const myBal = balances.find((b) => b.userId === userId)?.netBalancePaise ?? 0;

    if (myBal < 0) totalIOwePaise += Math.abs(myBal);
    if (myBal > 0) totalOwedToMePaise += myBal;

    let groupSpend = 0;
    for (const exp of group.expenses) {
      if (exp.status !== "ACTIVE" && exp.status !== "DISPUTED") continue;
      groupSpend += exp.amountPaise;
      totalGroupSpendingPaise += exp.amountPaise;

      const d = new Date(exp.expenseDate);
      const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const mySplit = exp.splits.find((s) => s.userId === userId)?.owedPaise ?? 0;

      if (mKey === currentMonthKey) myMonthlySpendingPaise += mySplit;
      if (mKey === prevMonthKey) prevMonthSpendingPaise += mySplit;

      const bucket = monthlyBuckets.get(mKey);
      if (bucket) {
        bucket.groupPaise += exp.amountPaise;
        bucket.mySharePaise += mySplit;
      }

      if (mySplit > 0) {
        categoryMap.set(exp.category, (categoryMap.get(exp.category) ?? 0) + mySplit);
      }

      recentTransactions.push({
        id: exp.id,
        title: exp.title,
        amountPaise: exp.amountPaise,
        mySharePaise: mySplit,
        category: exp.category,
        paymentMethod: exp.paymentMethod,
        expenseDate: exp.expenseDate,
        groupId: group.id,
        groupName: group.name,
        paidByNames: exp.payers.map((p) => p.user.name),
        status: exp.status,
      });
    }

    return {
      id: group.id,
      name: group.name,
      type: group.type,
      status: group.status,
      memberCount: group.members.length,
      totalSpentPaise: groupSpend,
      myBalancePaise: myBal,
      tripDestination: group.tripDestination,
      inviteCode: group.inviteCode,
    };
  });

  recentTransactions.sort((a, b) => new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime());

  // Payment requests involving current user
  const paymentRequests = await prisma.paymentRequest.findMany({
    where: {
      OR: [{ fromUserId: userId }, { toUserId: userId }],
      status: { in: ["PENDING", "ACCEPTED", "PAYMENT_REPORTED", "DISPUTED"] },
    },
    include: {
      fromUser: { select: { id: true, name: true, avatarColor: true } },
      toUser: { select: { id: true, name: true, avatarColor: true } },
      group: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  // Personal loans
  const personalLoans = await prisma.personalLoan.findMany({
    where: {
      OR: [{ lenderId: userId }, { borrowerId: userId }],
      status: { in: ["PENDING_CONFIRMATION", "ACTIVE", "PARTIALLY_REPAID", "DISPUTED"] },
    },
    include: {
      lender: { select: { id: true, name: true } },
      borrower: { select: { id: true, name: true } },
      repayments: true,
    },
  });

  let personalLentOutstandingPaise = 0;
  let personalBorrowedOutstandingPaise = 0;
  for (const loan of personalLoans) {
    const repaid = loan.repayments.reduce((s, r) => s + r.amountPaise, 0);
    const outstanding = Math.max(0, loan.amountPaise - repaid);
    if (loan.lenderId === userId) personalLentOutstandingPaise += outstanding;
    else personalBorrowedOutstandingPaise += outstanding;
  }

  // Upcoming recurring bills across user's groups
  const groupIds = memberships.map((m) => m.group.id);
  const upcomingRecurring = await prisma.recurringExpense.findMany({
    where: {
      groupId: { in: groupIds },
      isActive: true,
    },
    include: {
      group: { select: { id: true, name: true } },
      paidBy: { select: { id: true, name: true } },
    },
    orderBy: { nextDueDate: "asc" },
    take: 5,
  });

  // Contribution reminders (pending or upcoming funds)
  const contributionReminders = memberships.flatMap(({ group }) =>
    group.funds.map((fund) => {
      const myContrib = fund.contributions.find((c) => c.userId === userId);
      const collectedPaise = fund.contributions.reduce((s, c) => s + c.amountPaise, 0);
      return {
        fundId: fund.id,
        fundName: fund.name,
        groupId: group.id,
        groupName: group.name,
        defaultContributionPaise: fund.defaultContributionPaise,
        targetAmountPaise: fund.targetAmountPaise,
        collectedPaise,
        nextDeadline: fund.nextDeadline,
        myStatus: myContrib?.status ?? "PENDING",
        myPaidPaise: myContrib?.amountPaise ?? 0,
      };
    })
  );

  const budgets = await prisma.budget.findMany({
    where: { userId },
  });

  const categoryChartData = Array.from(categoryMap.entries())
    .map(([category, amountPaise]) => ({
      category,
      amountPaise,
      amountRupees: Math.round(amountPaise / 100),
    }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const monthlyChartData = Array.from(monthlyBuckets.values()).map((b) => ({
    label: b.label,
    groupRupees: Math.round(b.groupPaise / 100),
    myShareRupees: Math.round(b.mySharePaise / 100),
  }));

  const insights = generateInsights({
    monthlySpendPaise: myMonthlySpendingPaise,
    previousMonthSpendPaise: prevMonthSpendingPaise,
    categoryTotals: categoryChartData,
    expenses: recentTransactions.slice(0, 20),
    budgets,
  });

  const unreadNotificationsCount = await prisma.notification.count({
    where: { userId, isRead: false },
  });

  return {
    summary: {
      totalIOwePaise,
      totalOwedToMePaise,
      netGroupBalancePaise: totalOwedToMePaise - totalIOwePaise,
      totalGroupSpendingPaise,
      myMonthlySpendingPaise,
      personalLentOutstandingPaise,
      personalBorrowedOutstandingPaise,
      pendingRequestsCount: paymentRequests.length,
      unreadNotificationsCount,
    },
    groups: groupSummaries,
    recentTransactions: recentTransactions.slice(0, 10),
    paymentRequests,
    upcomingRecurring,
    contributionReminders,
    monthlyChartData,
    categoryChartData,
    insights,
  };
}
