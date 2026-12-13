import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
  phone: z.string().trim().max(20).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Valid email required").toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(6),
  newPassword: z.string().min(6, "Password must be at least 6 characters").max(100),
});

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  bio: z.string().trim().max(240).nullable().optional(),
  upiId: z.string().trim().max(80).nullable().optional(),
  defaultCurrency: z.string().min(3).max(5).optional(),
  notifyExpenses: z.boolean().optional(),
  notifyRequests: z.boolean().optional(),
  notifyRecurring: z.boolean().optional(),
  notifyContributions: z.boolean().optional(),
  privacyShowPhone: z.boolean().optional(),
  privacyAllowInvites: z.boolean().optional(),
  darkMode: z.boolean().optional(),
});

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, "Group name must be at least 2 characters").max(80),
  description: z.string().trim().max(300).optional(),
  type: z.enum(["HOSTEL", "PG", "ROOMMATES", "FRIENDS", "FAMILY", "TRAVEL", "OFFICE", "CUSTOM"]),
  currency: z.string().min(3).max(5).default("INR"),
  tripDestination: z.string().trim().max(100).optional(),
  tripStartDate: z.string().optional(),
  tripEndDate: z.string().optional(),
  tripBudgetPaise: z.number().int().nonnegative().optional(),
  memberEmails: z.array(z.string().email()).optional(),
});

export const updateGroupSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).nullable().optional(),
  type: z.enum(["HOSTEL", "PG", "ROOMMATES", "FRIENDS", "FAMILY", "TRAVEL", "OFFICE", "CUSTOM"]).optional(),
  status: z.enum(["ACTIVE", "CLOSED", "ARCHIVED"]).optional(),
  tripDestination: z.string().trim().max(100).nullable().optional(),
  tripStartDate: z.string().nullable().optional(),
  tripEndDate: z.string().nullable().optional(),
  tripBudgetPaise: z.number().int().nonnegative().nullable().optional(),
});

export const createExpenseSchema = z.object({
  groupId: z.string().min(1, "Group is required"),
  title: z.string().trim().min(1, "Title is required").max(120),
  description: z.string().trim().max(400).optional(),
  amountPaise: z.number().int().positive("Amount must be greater than ₹0"),
  originalAmountMinor: z.number().int().positive().optional(),
  originalCurrency: z.string().min(3).max(5).default("INR"),
  exchangeRateMicro: z.number().int().positive().default(1_000_000),
  category: z.string().min(1).max(60),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).default("UPI"),
  splitMethod: z.enum(["EQUAL", "UNEQUAL", "PERCENTAGE", "EXACT", "SHARES", "SELECTED"]),
  expenseDate: z.string().optional(),
  notes: z.string().trim().max(500).optional(),
  isOfflineSynced: z.boolean().optional(),
  payers: z
    .array(
      z.object({
        userId: z.string().min(1),
        paidPaise: z.number().int().positive(),
      })
    )
    .min(1, "At least one payer is required"),
  participants: z
    .array(
      z.object({
        userId: z.string().min(1),
        isAbsent: z.boolean().optional(),
        guestName: z.string().trim().max(60).optional(),
        isGuest: z.boolean().optional(),
        exactPaise: z.number().int().nonnegative().optional(),
        percentageBps: z.number().int().nonnegative().optional(),
        shareWeight: z.number().int().nonnegative().optional(),
      })
    )
    .min(1, "At least one participant is required"),
  receipt: z
    .object({
      fileName: z.string().max(180),
      mimeType: z.string().max(80),
      fileSize: z.number().int().max(2_500_000),
      dataUrl: z.string().max(3_500_000),
      ocrText: z.string().max(5000).optional(),
      extractedAmountPaise: z.number().int().positive().optional(),
      extractedMerchant: z.string().max(100).optional(),
    })
    .optional(),
});

export const createSettlementSchema = z.object({
  groupId: z.string().min(1),
  fromUserId: z.string().min(1),
  toUserId: z.string().min(1),
  amountPaise: z.number().int().positive("Settlement amount must be positive"),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).default("UPI"),
  referenceNote: z.string().trim().max(180).optional(),
});

export const createPaymentRequestSchema = z.object({
  groupId: z.string().optional().nullable(),
  fromUserId: z.string().min(1, "Select who should pay"),
  amountPaise: z.number().int().positive("Amount must be positive"),
  reason: z.string().trim().min(2, "Reason is required").max(200),
  expenseId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  attachmentName: z.string().max(180).optional().nullable(),
  attachmentNote: z.string().max(300).optional().nullable(),
});

export const createLoanSchema = z.object({
  direction: z.enum(["LENT", "BORROWED"]),
  counterpartyUserId: z.string().min(1, "Select a friend"),
  amountPaise: z.number().int().positive("Loan amount must be positive"),
  reason: z.string().trim().min(2).max(200),
  loanDate: z.string().optional(),
  dueDate: z.string().optional().nullable(),
});

export const createRecurringSchema = z.object({
  groupId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  amountPaise: z.number().int().positive(),
  category: z.string().min(1).max(60),
  paymentMethod: z.enum(["CASH", "UPI", "BANK_TRANSFER", "CARD", "OTHER"]).default("UPI"),
  splitMethod: z.enum(["EQUAL", "SELECTED"]).default("EQUAL"),
  frequency: z.enum(["WEEKLY", "MONTHLY", "QUARTERLY", "YEARLY"]),
  nextDueDate: z.string(),
  paidById: z.string().min(1),
  participantIds: z.array(z.string().min(1)).min(1),
});
