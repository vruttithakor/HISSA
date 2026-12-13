import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding HISSA database...");

  // Clear existing data in dependency order
  await prisma.dispute.deleteMany();
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.receipt.deleteMany();
  await prisma.paymentConfirmation.deleteMany();
  await prisma.paymentRequest.deleteMany();
  await prisma.loanRepayment.deleteMany();
  await prisma.personalLoan.deleteMany();
  await prisma.fundTransaction.deleteMany();
  await prisma.contribution.deleteMany();
  await prisma.groupFund.deleteMany();
  await prisma.recurringExpense.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.expenseSplit.deleteMany();
  await prisma.expenseParticipant.deleteMany();
  await prisma.expensePayer.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.groupMember.deleteMany();
  await prisma.budget.deleteMany();
  await prisma.subscription.deleteMany();
  await prisma.group.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.user.deleteMany();

  const demoPasswordHash = await bcrypt.hash("Demo@1234", 10);

  const usersData = [
    {
      id: "usr_neev",
      email: "neev@hissa.app",
      name: "Neev Patel",
      phone: "+91 98250 11223",
      avatarColor: "#1F5E43",
      plan: "HISSA_PLUS",
      isDemo: true,
      upiId: "neev.patel@okhdfcbank",
      bio: "CS Junior at Hostel Block B • Always tracking the weekend Goa fund.",
    },
    {
      id: "usr_rahul",
      email: "rahul@hissa.app",
      name: "Rahul Sharma",
      phone: "+91 98111 44556",
      avatarColor: "#D9822B",
      plan: "FREE",
      isDemo: true,
      upiId: "rahul.sharma@oksbi",
      bio: "Room 304 roommate • Coffee & biryani coordinator.",
    },
    {
      id: "usr_jay",
      email: "jay@hissa.app",
      name: "Jay Verma",
      phone: "+91 97654 33221",
      avatarColor: "#2B6CB0",
      plan: "FREE",
      isDemo: true,
      upiId: "jayverma@okaxis",
      bio: "Intern at FinTech Hub • Pays Wi-Fi on time.",
    },
    {
      id: "usr_meet",
      email: "meet@hissa.app",
      name: "Meet Shah",
      phone: "+91 99099 77881",
      avatarColor: "#0D9488",
      plan: "FREE",
      isDemo: true,
      upiId: "meet.shah@ybl",
      bio: "Foodie & road-trip DJ.",
    },
    {
      id: "usr_ananya",
      email: "ananya@hissa.app",
      name: "Ananya Iyer",
      phone: "+91 98450 22990",
      avatarColor: "#805AD5",
      plan: "HISSA_PLUS",
      isDemo: true,
      upiId: "ananya.iyer@okicici",
      bio: "Design lead & Goa trip itinerary planner.",
    },
    {
      id: "usr_kabir",
      email: "kabir@hissa.app",
      name: "Kabir Nair",
      phone: "+91 98801 66554",
      avatarColor: "#C05621",
      plan: "PG_OWNER",
      isDemo: true,
      upiId: "kabir.nair@paytm",
      bio: "PG Coordinator & hostel cricket captain.",
    },
  ];

  for (const u of usersData) {
    await prisma.user.create({
      data: {
        id: u.id,
        email: u.email,
        passwordHash: demoPasswordHash,
        name: u.name,
        phone: u.phone,
        avatarColor: u.avatarColor,
        plan: u.plan,
        isDemo: u.isDemo,
        profile: {
          create: {
            bio: u.bio,
            upiId: u.upiId,
            defaultCurrency: "INR",
          },
        },
        subscriptions: {
          create: {
            plan: u.plan,
            billingCycle: "MONTHLY",
            pricePaise: u.plan === "HISSA_PLUS" ? 4900 : u.plan === "PG_OWNER" ? 29900 : 0,
            status: "ACTIVE",
          },
        },
      },
    });
  }

  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

  // Group 1: Flat 304 Roommates (5 members)
  const flatGroup = await prisma.group.create({
    data: {
      id: "grp_flat304",
      name: "Flat 304 — Koramangala",
      description: "Monthly rent, Wi-Fi, cook, electricity, groceries & weekend chai.",
      type: "ROOMMATES",
      currency: "INR",
      status: "ACTIVE",
      inviteCode: "HSA-304FLT",
      createdById: "usr_neev",
      members: {
        create: [
          { userId: "usr_neev", role: "ADMIN", weightDays: 30 },
          { userId: "usr_rahul", role: "MEMBER", weightDays: 30 },
          { userId: "usr_jay", role: "MEMBER", weightDays: 30 },
          { userId: "usr_meet", role: "MEMBER", weightDays: 30 },
          { userId: "usr_kabir", role: "MEMBER", weightDays: 15 }, // Mid-month join example
        ],
      },
    },
  });

  // Group 2: Goa Beach & Shack Escape (Travel Group, 5 members)
  const goaGroup = await prisma.group.create({
    data: {
      id: "grp_goa2026",
      name: "Goa Monsoon Escape",
      description: "North Goa villa, scooters, beach shacks & water sports.",
      type: "TRAVEL",
      currency: "INR",
      status: "ACTIVE",
      inviteCode: "HSA-GOA26",
      tripDestination: "Anjuna & Vagator, Goa",
      tripStartDate: daysAgo(12),
      tripEndDate: daysAgo(8),
      tripBudgetPaise: 5_000_000, // ₹50,000
      createdById: "usr_ananya",
      members: {
        create: [
          { userId: "usr_ananya", role: "ADMIN", weightDays: 5 },
          { userId: "usr_neev", role: "ADMIN", weightDays: 5 },
          { userId: "usr_rahul", role: "MEMBER", weightDays: 5 },
          { userId: "usr_jay", role: "MEMBER", weightDays: 5 },
          { userId: "usr_meet", role: "MEMBER", weightDays: 5 },
        ],
      },
    },
  });

  // Group 3: Hostel Block B Mess & Chai Squad (5 members)
  const hostelGroup = await prisma.group.create({
    data: {
      id: "grp_hostelb",
      name: "Block B Midnight Canteen",
      description: "Hostel late-night Maggie, birthday cakes & printouts.",
      type: "HOSTEL",
      currency: "INR",
      status: "ACTIVE",
      inviteCode: "HSA-BLKB9",
      createdById: "usr_neev",
      members: {
        create: [
          { userId: "usr_neev", role: "ADMIN", weightDays: 30 },
          { userId: "usr_rahul", role: "MEMBER", weightDays: 30 },
          { userId: "usr_jay", role: "MEMBER", weightDays: 30 },
          { userId: "usr_ananya", role: "MEMBER", weightDays: 30 },
          { userId: "usr_kabir", role: "MEMBER", weightDays: 30 },
        ],
      },
    },
  });

  // Helper to seed exact expenses cleanly
  async function seedExpense(input: {
    id: string;
    groupId: string;
    title: string;
    description?: string;
    amountPaise: number;
    category: string;
    paymentMethod: string;
    splitMethod: string;
    expenseDate: Date;
    createdById: string;
    payers: { userId: string; paidPaise: number }[];
    splits: { userId: string; owedPaise: number; shareWeight?: number; percentageBps?: number }[];
    notes?: string;
    originalCurrency?: string;
    originalAmountMinor?: number;
    exchangeRateMicro?: number;
  }) {
    await prisma.expense.create({
      data: {
        id: input.id,
        groupId: input.groupId,
        title: input.title,
        description: input.description ?? null,
        amountPaise: input.amountPaise,
        originalCurrency: input.originalCurrency ?? "INR",
        originalAmountMinor: input.originalAmountMinor ?? input.amountPaise,
        exchangeRateMicro: input.exchangeRateMicro ?? 1_000_000,
        category: input.category,
        paymentMethod: input.paymentMethod,
        splitMethod: input.splitMethod,
        expenseDate: input.expenseDate,
        notes: input.notes ?? null,
        createdById: input.createdById,
        payers: {
          create: input.payers,
        },
        participants: {
          create: input.splits.map((s) => ({
            userId: s.userId,
            shareWeight: s.shareWeight ?? 1,
            percentageBps: s.percentageBps ?? null,
          })),
        },
        splits: {
          create: input.splits.map((s) => ({
            userId: s.userId,
            owedPaise: s.owedPaise,
          })),
        },
      },
    });
  }

  // Flat 304 Expenses
  await seedExpense({
    id: "exp_flat_rent",
    groupId: flatGroup.id,
    title: "December Apartment Rent",
    description: "Paid to landlord via NEFT; Kabir joined mid-month (pro-rata share).",
    amountPaise: 2_700_000, // ₹27,000
    category: "Rent & Utilities",
    paymentMethod: "BANK_TRANSFER",
    splitMethod: "SHARES",
    expenseDate: daysAgo(10),
    createdById: "usr_neev",
    payers: [{ userId: "usr_neev", paidPaise: 2_700_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 600_000, shareWeight: 2 },
      { userId: "usr_rahul", owedPaise: 600_000, shareWeight: 2 },
      { userId: "usr_jay", owedPaise: 600_000, shareWeight: 2 },
      { userId: "usr_meet", owedPaise: 600_000, shareWeight: 2 },
      { userId: "usr_kabir", owedPaise: 300_000, shareWeight: 1 },
    ],
    notes: "Kabir moved in on the 16th so pays half share.",
  });

  await seedExpense({
    id: "exp_flat_groceries",
    groupId: flatGroup.id,
    title: "Blinkit & BigBasket Groceries",
    description: "Milk, eggs, atta, coffee, detergent & snacks",
    amountPaise: 250_000, // ₹2,500
    category: "Groceries",
    paymentMethod: "UPI",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(6),
    createdById: "usr_rahul",
    payers: [{ userId: "usr_rahul", paidPaise: 250_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 50_000 },
      { userId: "usr_rahul", owedPaise: 50_000 },
      { userId: "usr_jay", owedPaise: 50_000 },
      { userId: "usr_meet", owedPaise: 50_000 },
      { userId: "usr_kabir", owedPaise: 50_000 },
    ],
  });

  await seedExpense({
    id: "exp_flat_wifi",
    groupId: flatGroup.id,
    title: "ACT Fibernet 300Mbps Wi-Fi",
    description: "Monthly fiber broadband bill",
    amountPaise: 149_500, // ₹1,495
    category: "Rent & Utilities",
    paymentMethod: "UPI",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(4),
    createdById: "usr_jay",
    payers: [{ userId: "usr_jay", paidPaise: 149_500 }],
    splits: [
      { userId: "usr_neev", owedPaise: 29_900 },
      { userId: "usr_rahul", owedPaise: 29_900 },
      { userId: "usr_jay", owedPaise: 29_900 },
      { userId: "usr_meet", owedPaise: 29_900 },
      { userId: "usr_kabir", owedPaise: 29_900 },
    ],
  });

  await seedExpense({
    id: "exp_flat_electricity",
    groupId: flatGroup.id,
    title: "BESCOM Electricity Bill",
    description: "AC room vs non-AC rooms split unequally",
    amountPaise: 320_000, // ₹3,200
    category: "Rent & Utilities",
    paymentMethod: "CARD",
    splitMethod: "UNEQUAL",
    expenseDate: daysAgo(2),
    createdById: "usr_neev",
    payers: [{ userId: "usr_neev", paidPaise: 320_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 80_000 },
      { userId: "usr_rahul", owedPaise: 80_000 },
      { userId: "usr_jay", owedPaise: 60_000 },
      { userId: "usr_meet", owedPaise: 60_000 },
      { userId: "usr_kabir", owedPaise: 40_000 },
    ],
  });

  // Historical previous month expenses for realistic charts
  await seedExpense({
    id: "exp_flat_nov_rent",
    groupId: flatGroup.id,
    title: "November Apartment Rent",
    amountPaise: 2_400_000, // ₹24,000
    category: "Rent & Utilities",
    paymentMethod: "BANK_TRANSFER",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(38),
    createdById: "usr_neev",
    payers: [{ userId: "usr_neev", paidPaise: 2_400_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 600_000 },
      { userId: "usr_rahul", owedPaise: 600_000 },
      { userId: "usr_jay", owedPaise: 600_000 },
      { userId: "usr_meet", owedPaise: 600_000 },
    ],
  });

  await seedExpense({
    id: "exp_flat_oct_groceries",
    groupId: flatGroup.id,
    title: "October Kitchen Restock",
    amountPaise: 420_000,
    category: "Groceries",
    paymentMethod: "UPI",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(65),
    createdById: "usr_meet",
    payers: [{ userId: "usr_meet", paidPaise: 420_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 105_000 },
      { userId: "usr_rahul", owedPaise: 105_000 },
      { userId: "usr_jay", owedPaise: 105_000 },
      { userId: "usr_meet", owedPaise: 105_000 },
    ],
  });

  // Goa Trip Expenses
  await seedExpense({
    id: "exp_goa_villa",
    groupId: goaGroup.id,
    title: "Anjuna Beachfront Villa (3 Nights)",
    description: "Split booking paid jointly by Ananya & Neev",
    amountPaise: 1_800_000, // ₹18,000
    category: "Accommodation",
    paymentMethod: "CARD",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(12),
    createdById: "usr_ananya",
    payers: [
      { userId: "usr_ananya", paidPaise: 1_000_000 },
      { userId: "usr_neev", paidPaise: 800_000 },
    ],
    splits: [
      { userId: "usr_ananya", owedPaise: 360_000 },
      { userId: "usr_neev", owedPaise: 360_000 },
      { userId: "usr_rahul", owedPaise: 360_000 },
      { userId: "usr_jay", owedPaise: 360_000 },
      { userId: "usr_meet", owedPaise: 360_000 },
    ],
  });

  await seedExpense({
    id: "exp_goa_scooters",
    groupId: goaGroup.id,
    title: "Activa Scooters & Petrol (4 Days)",
    amountPaise: 450_000, // ₹4,500
    category: "Transport",
    paymentMethod: "CASH",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(11),
    createdById: "usr_rahul",
    payers: [{ userId: "usr_rahul", paidPaise: 450_000 }],
    splits: [
      { userId: "usr_ananya", owedPaise: 90_000 },
      { userId: "usr_neev", owedPaise: 90_000 },
      { userId: "usr_rahul", owedPaise: 90_000 },
      { userId: "usr_jay", owedPaise: 90_000 },
      { userId: "usr_meet", owedPaise: 90_000 },
    ],
  });

  await seedExpense({
    id: "exp_goa_shack",
    groupId: goaGroup.id,
    title: "Curlies Shack Seafood & Mocktails",
    description: "Jay skipped seafood platter; unequal split",
    amountPaise: 620_000, // ₹6,200
    category: "Food & Dining",
    paymentMethod: "UPI",
    splitMethod: "SELECTED",
    expenseDate: daysAgo(10),
    createdById: "usr_neev",
    payers: [{ userId: "usr_neev", paidPaise: 620_000 }],
    splits: [
      { userId: "usr_ananya", owedPaise: 155_000 },
      { userId: "usr_neev", owedPaise: 155_000 },
      { userId: "usr_rahul", owedPaise: 155_000 },
      { userId: "usr_meet", owedPaise: 155_000 },
    ],
  });

  await seedExpense({
    id: "exp_goa_kayak",
    groupId: goaGroup.id,
    title: "Backwater Kayaking & Parasailing",
    amountPaise: 480_000, // ₹4,800
    category: "Tickets & Activities",
    paymentMethod: "UPI",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(9),
    createdById: "usr_meet",
    payers: [{ userId: "usr_meet", paidPaise: 480_000 }],
    splits: [
      { userId: "usr_ananya", owedPaise: 160_000 },
      { userId: "usr_neev", owedPaise: 160_000 },
      { userId: "usr_meet", owedPaise: 160_000 },
    ],
  });

  // Hostel Block B Expenses
  await seedExpense({
    id: "exp_hostel_pizza",
    groupId: hostelGroup.id,
    title: "Domino's Exam Night Feast",
    amountPaise: 185_000, // ₹1,850
    category: "Food & Dining",
    paymentMethod: "UPI",
    splitMethod: "EQUAL",
    expenseDate: daysAgo(3),
    createdById: "usr_neev",
    payers: [{ userId: "usr_neev", paidPaise: 185_000 }],
    splits: [
      { userId: "usr_neev", owedPaise: 37_000 },
      { userId: "usr_rahul", owedPaise: 37_000 },
      { userId: "usr_jay", owedPaise: 37_000 },
      { userId: "usr_ananya", owedPaise: 37_000 },
      { userId: "usr_kabir", owedPaise: 37_000 },
    ],
  });

  // Confirmed Settlements
  await prisma.settlement.createMany({
    data: [
      {
        id: "stl_1",
        groupId: flatGroup.id,
        fromUserId: "usr_rahul",
        toUserId: "usr_neev",
        amountPaise: 600_000, // ₹6,000
        paymentMethod: "UPI",
        referenceNote: "Nov Rent UPI #432910",
        status: "CONFIRMED",
        settledAt: daysAgo(32),
        createdById: "usr_rahul",
      },
      {
        id: "stl_2",
        groupId: flatGroup.id,
        fromUserId: "usr_jay",
        toUserId: "usr_neev",
        amountPaise: 600_000,
        paymentMethod: "UPI",
        referenceNote: "Nov Rent settled",
        status: "CONFIRMED",
        settledAt: daysAgo(30),
        createdById: "usr_jay",
      },
      {
        id: "stl_3",
        groupId: flatGroup.id,
        fromUserId: "usr_meet",
        toUserId: "usr_neev",
        amountPaise: 400_000,
        paymentMethod: "BANK_TRANSFER",
        referenceNote: "Partial rent transfer",
        status: "CONFIRMED",
        settledAt: daysAgo(25),
        createdById: "usr_meet",
      },
    ],
  });

  // Payment Requests across statuses
  await prisma.paymentRequest.create({
    data: {
      id: "pr_1",
      groupId: flatGroup.id,
      fromUserId: "usr_rahul",
      toUserId: "usr_neev",
      expenseId: "exp_flat_rent",
      amountPaise: 600_000,
      reason: "December Flat 304 Rent share",
      dueDate: daysFromNow(3),
      status: "PENDING",
    },
  });

  await prisma.paymentRequest.create({
    data: {
      id: "pr_2",
      groupId: goaGroup.id,
      fromUserId: "usr_jay",
      toUserId: "usr_ananya",
      expenseId: "exp_goa_villa",
      amountPaise: 360_000,
      reason: "Goa Villa stay contribution",
      dueDate: daysFromNow(2),
      status: "PAYMENT_REPORTED",
      reportedMethod: "UPI",
      reportedReference: "UTR 612938471204",
      reportedAt: daysAgo(1),
      attachmentName: "gpay-utr-receipt.png",
      attachmentNote: "Screenshot attached (unverified until Ananya confirms)",
      confirmations: {
        create: {
          confirmedById: "usr_jay",
          status: "REPORTED",
          note: "Paid via GPay UPI",
        },
      },
    },
  });

  await prisma.paymentRequest.create({
    data: {
      id: "pr_3",
      groupId: hostelGroup.id,
      fromUserId: "usr_kabir",
      toUserId: "usr_neev",
      expenseId: "exp_hostel_pizza",
      amountPaise: 37_000,
      reason: "Domino's Exam Night Feast share",
      dueDate: daysFromNow(5),
      status: "ACCEPTED",
    },
  });

  // Personal Loans (Lending & Borrowing)
  await prisma.personalLoan.create({
    data: {
      id: "loan_1",
      lenderId: "usr_neev",
      borrowerId: "usr_meet",
      amountPaise: 300_000, // ₹3,000
      reason: "Emergency train ticket booking",
      loanDate: daysAgo(14),
      dueDate: daysFromNow(10),
      status: "PARTIALLY_REPAID",
      lenderConfirmed: true,
      borrowerConfirmed: true,
      repayments: {
        create: [
          {
            amountPaise: 120_000, // ₹1,200 repaid
            paymentMethod: "UPI",
            note: "First installment via PhonePe",
            paidAt: daysAgo(5),
            recordedById: "usr_meet",
            confirmedByOther: true,
          },
        ],
      },
    },
  });

  await prisma.personalLoan.create({
    data: {
      id: "loan_2",
      lenderId: "usr_ananya",
      borrowerId: "usr_neev",
      amountPaise: 85_000, // ₹850
      reason: "Concert pass front-row upgrade",
      loanDate: daysAgo(4),
      dueDate: daysFromNow(7),
      status: "ACTIVE",
      lenderConfirmed: true,
      borrowerConfirmed: true,
    },
  });

  // Group Common Fund + Contributions
  const flatFund = await prisma.groupFund.create({
    data: {
      id: "fund_flat304",
      groupId: flatGroup.id,
      name: "Flat 304 Kitchen & Utility Pool",
      description: "Virtual monthly pool for maid, water cans, gas cylinders & shared staples.",
      targetAmountPaise: 500_000, // ₹5,000/month target
      ruleType: "MONTHLY",
      defaultContributionPaise: 100_000, // ₹1,000 per member
      nextDeadline: daysFromNow(4),
      isVirtualLedger: true,
      contributions: {
        create: [
          {
            userId: "usr_neev",
            amountPaise: 100_000,
            periodLabel: "December 2026",
            status: "PAID",
            paidAt: daysAgo(9),
            note: "Transferred to pool ledger",
          },
          {
            userId: "usr_rahul",
            amountPaise: 120_000,
            periodLabel: "December 2026",
            status: "OVERPAID",
            paidAt: daysAgo(8),
            note: "₹200 credit carried forward",
          },
          {
            userId: "usr_jay",
            amountPaise: 100_000,
            periodLabel: "December 2026",
            status: "PAID",
            paidAt: daysAgo(7),
          },
          {
            userId: "usr_meet",
            amountPaise: 0,
            periodLabel: "December 2026",
            status: "PENDING",
          },
          {
            userId: "usr_kabir",
            amountPaise: 50_000,
            periodLabel: "December 2026",
            status: "PAID",
            paidAt: daysAgo(5),
            note: "Half-month pro-rata",
          },
        ],
      },
      transactions: {
        create: [
          {
            type: "CONTRIBUTION",
            amountPaise: 370_000,
            description: "December member contributions recorded",
            requestedById: "usr_neev",
            status: "COMPLETED",
          },
          {
            type: "WITHDRAWAL_APPROVED",
            amountPaise: 95_000,
            description: "Indane Cooking Gas Cylinder + Bisleri 20L cans",
            requestedById: "usr_rahul",
            status: "APPROVED",
            approvalsJson: JSON.stringify(["usr_neev", "usr_jay"]),
          },
          {
            type: "WITHDRAWAL_REQUEST",
            amountPaise: 150_000,
            description: "Maid monthly salary (Sunita Didi)",
            requestedById: "usr_neev",
            status: "PENDING",
            approvalsJson: JSON.stringify(["usr_neev"]),
          },
        ],
      },
    },
  });

  // Recurring Expenses
  await prisma.recurringExpense.createMany({
    data: [
      {
        id: "rec_rent",
        groupId: flatGroup.id,
        title: "Apartment Monthly Rent",
        amountPaise: 2_700_000,
        category: "Rent & Utilities",
        paymentMethod: "BANK_TRANSFER",
        splitMethod: "EQUAL",
        frequency: "MONTHLY",
        nextDueDate: daysFromNow(18),
        paidById: "usr_neev",
        participantIdsJson: JSON.stringify(["usr_neev", "usr_rahul", "usr_jay", "usr_meet", "usr_kabir"]),
        isActive: true,
        lastGeneratedAt: daysAgo(10),
        createdById: "usr_neev",
      },
      {
        id: "rec_wifi",
        groupId: flatGroup.id,
        title: "ACT Fibernet 300Mbps Wi-Fi",
        amountPaise: 149_500,
        category: "Rent & Utilities",
        paymentMethod: "UPI",
        splitMethod: "EQUAL",
        frequency: "MONTHLY",
        nextDueDate: daysFromNow(5),
        paidById: "usr_jay",
        participantIdsJson: JSON.stringify(["usr_neev", "usr_rahul", "usr_jay", "usr_meet", "usr_kabir"]),
        isActive: true,
        lastGeneratedAt: daysAgo(4),
        createdById: "usr_jay",
      },
      {
        id: "rec_spotify",
        groupId: hostelGroup.id,
        title: "Spotify Family Plan",
        amountPaise: 17_900, // ₹179
        category: "Subscriptions",
        paymentMethod: "CARD",
        splitMethod: "EQUAL",
        frequency: "MONTHLY",
        nextDueDate: daysFromNow(2),
        paidById: "usr_ananya",
        participantIdsJson: JSON.stringify(["usr_neev", "usr_rahul", "usr_jay", "usr_ananya", "usr_kabir"]),
        isActive: true,
        createdById: "usr_ananya",
      },
    ],
  });

  // Budgets
  await prisma.budget.createMany({
    data: [
      {
        userId: "usr_neev",
        category: "Food & Dining",
        monthlyLimitPaise: 400_000, // ₹4,000
        alertThresholdPct: 80,
      },
      {
        userId: "usr_neev",
        category: "Rent & Utilities",
        monthlyLimitPaise: 850_000, // ₹8,500
        alertThresholdPct: 85,
      },
    ],
  });

  // Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: "usr_neev",
        type: "REQUEST",
        title: "Pending contribution from Meet",
        message: "Meet Shah's ₹1,000 December contribution to Flat 304 Pool is due in 4 days.",
        linkUrl: "/funds",
        isRead: false,
      },
      {
        userId: "usr_neev",
        type: "RECURRING",
        title: "Spotify Family Plan due in 2 days",
        message: "₹179 recurring expense for Block B Midnight Canteen comes up soon.",
        linkUrl: "/recurring",
        isRead: false,
      },
      {
        userId: "usr_neev",
        type: "EXPENSE",
        title: "Goa Monsoon Escape summary ready",
        message: "Your Goa trip logged 4 expenses totaling ₹33,500 across 5 friends.",
        linkUrl: `/groups/${goaGroup.id}`,
        isRead: true,
      },
    ],
  });

  // Activity Logs
  await prisma.activityLog.createMany({
    data: [
      {
        groupId: flatGroup.id,
        expenseId: "exp_flat_rent",
        actorId: "usr_neev",
        action: "EXPENSE_CREATED",
        entityType: "Expense",
        entityId: "exp_flat_rent",
        detailsJson: JSON.stringify({ title: "December Apartment Rent", amountPaise: 2_700_000 }),
      },
      {
        groupId: goaGroup.id,
        expenseId: "exp_goa_villa",
        actorId: "usr_ananya",
        action: "EXPENSE_CREATED",
        entityType: "Expense",
        entityId: "exp_goa_villa",
        detailsJson: JSON.stringify({ title: "Anjuna Beachfront Villa (3 Nights)", amountPaise: 1_800_000 }),
      },
      {
        groupId: flatGroup.id,
        actorId: "usr_rahul",
        action: "FUND_WITHDRAWAL_APPROVED",
        entityType: "GroupFund",
        entityId: flatFund.id,
        detailsJson: JSON.stringify({ amountPaise: 95_000, item: "Cooking Gas + Water" }),
      },
    ],
  });

  console.log("Seed completed successfully! Demo login: neev@hissa.app / Demo@1234");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
