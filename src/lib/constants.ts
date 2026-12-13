export const GROUP_TYPES = [
  { value: "HOSTEL", label: "Hostel", description: "Mess bills, snacks, room supplies & dorm sharing" },
  { value: "PG", label: "PG / Paying Guest", description: "Rent, electricity, tiffin & shared utilities" },
  { value: "ROOMMATES", label: "Roommates", description: "Apartment rent, groceries, Wi-Fi & maid" },
  { value: "FRIENDS", label: "Friends", description: "Dinners, movies, outings & weekend plans" },
  { value: "FAMILY", label: "Family", description: "Household expenses, gifts & family events" },
  { value: "TRAVEL", label: "Travel & Trips", description: "Flights, stays, cabs, tickets & multi-currency" },
  { value: "OFFICE", label: "Office & Team", description: "Team lunches, chai, farewells & offsites" },
  { value: "CUSTOM", label: "Custom", description: "Any community, club, or shared project" },
] as const;

export const EXPENSE_CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Rent & Utilities",
  "Transport",
  "Accommodation",
  "Tickets & Activities",
  "Shopping",
  "Health & Pharmacy",
  "Subscriptions",
  "Other",
] as const;

export const PAYMENT_METHODS = [
  { value: "UPI", label: "UPI" },
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
] as const;

export const SPLIT_METHODS = [
  { value: "EQUAL", label: "Equal Split", short: "Equal" },
  { value: "UNEQUAL", label: "Unequal Split", short: "Unequal" },
  { value: "PERCENTAGE", label: "Percentage (%)", short: "%" },
  { value: "EXACT", label: "Exact Amount (₹)", short: "Exact" },
  { value: "SHARES", label: "Share / Day Weight", short: "Shares" },
  { value: "SELECTED", label: "Selected Members", short: "Selected" },
] as const;

export const CURRENCIES = [
  { code: "INR", symbol: "₹", name: "Indian Rupee", rateToInrMicro: 1_000_000 },
  { code: "USD", symbol: "$", name: "US Dollar", rateToInrMicro: 84_500_000 },
  { code: "EUR", symbol: "€", name: "Euro", rateToInrMicro: 90_200_000 },
  { code: "GBP", symbol: "£", name: "British Pound", rateToInrMicro: 106_800_000 },
  { code: "AED", symbol: "AED ", name: "UAE Dirham", rateToInrMicro: 23_000_000 },
  { code: "THB", symbol: "฿", name: "Thai Baht", rateToInrMicro: 2_450_000 },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar", rateToInrMicro: 63_100_000 },
] as const;

export const AVATAR_COLORS = [
  "#1F5E43",
  "#2E7D5B",
  "#D9822B",
  "#2B6CB0",
  "#805AD5",
  "#C05621",
  "#0D9488",
  "#B83280",
] as const;

export const PRICING_PLANS = [
  {
    id: "FREE",
    name: "HISSA Free",
    priceMonthly: "₹0",
    priceYearly: "₹0",
    tagline: "Everything friends & roommates need every day.",
    badge: "Most Popular",
    features: [
      "Unlimited groups & friends",
      "All 6 split methods (Equal, Unequal, %, Exact, Shares, Selected)",
      "Automatic debt simplification engine",
      "Payment requests & dual confirmations",
      "Personal lending & borrowing ledger",
      "Basic transaction history & CSV export",
    ],
  },
  {
    id: "HISSA_PLUS",
    name: "HISSA Plus",
    priceMonthly: "₹49/month",
    priceYearly: "₹399/year",
    tagline: "Proposed plan for power travelers & smart budgeting.",
    badge: "Proposed Test Price",
    features: [
      "Everything in HISSA Free",
      "Monthly financial insights & anomaly alerts",
      "Unlimited PDF/CSV & trip settlement exports",
      "Receipt scanning & smart OCR allowance",
      "Custom expense categories & budget alerts",
      "Advanced recurring bill automation",
    ],
  },
  {
    id: "PG_OWNER",
    name: "HISSA for PG Owners",
    priceMonthly: "₹199–₹499/month",
    priceYearly: "Custom annual",
    tagline: "Proposed plan for hostels, PGs, and co-living spaces.",
    badge: "Co-Living Suite",
    features: [
      "Multiple PG & hostel group management",
      "Tenant & room occupancy overview",
      "Monthly rent & utility tracking",
      "Common fund & mess contribution reports",
      "Payment status monitoring & reminders",
      "Mid-month join & pro-rata day splits",
    ],
  },
] as const;
