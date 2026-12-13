import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Check,
  HandCoins,
  PiggyBank,
  Plane,
  Receipt,
  ShieldCheck,
  Sparkles,
  Split,
  Users,
} from "lucide-react";
import { HissaLogo } from "@/components/HissaLogo";
import { LandingInteractiveDemo } from "@/components/LandingInteractiveDemo";
import { PRICING_PLANS } from "@/lib/constants";

const FEATURES = [
  {
    icon: Split,
    title: "6 Precision Split Methods",
    desc: "Equal, unequal, percentage, exact rupees, share/day weights, and selected members — validated to the exact paisa.",
  },
  {
    icon: Sparkles,
    title: "Minimum-Step Settlements",
    desc: "Our settlement engine reduces messy group IOUs into the fewest possible UPI or bank transfers.",
  },
  {
    icon: Receipt,
    title: "Payment Requests & Proofs",
    desc: "Request money, let payers mark UTRs, and confirm actual receipt before updating balances.",
  },
  {
    icon: HandCoins,
    title: "Personal Lending Ledger",
    desc: "Track money lent to or borrowed from friends with partial repayments, separate from group tabs.",
  },
  {
    icon: PiggyBank,
    title: "Common Fund & Pool Ledger",
    desc: "Run monthly hostel/flat pools with targets, overpayment credits, and member-approved withdrawals.",
  },
  {
    icon: CalendarClock,
    title: "Recurring Bills & Reminders",
    desc: "Automate monthly rent, Wi-Fi, electricity, and shared OTT subscriptions with timely due alerts.",
  },
  {
    icon: Plane,
    title: "Travel & Multi-Currency",
    desc: "Manage Goa trips or international holidays with budgets, selective activities, and final trip reports.",
  },
  {
    icon: BarChart3,
    title: "Smart Insights & Voice Entry",
    desc: "Speak or type expenses naturally, catch duplicates automatically, and monitor category budgets.",
  },
];

const USE_CASES = [
  { title: "Hostel & Dorms", desc: "Midnight snacks, birthday cakes, mess extras, and shared printouts." },
  { title: "PG & Co-living", desc: "Monthly rent, electricity meters, tiffin pools, and mid-month joiners." },
  { title: "Flatmates", desc: "Groceries, maid salary, Wi-Fi, gas cylinders, and transparent monthly closeouts." },
  { title: "Travelling Groups", desc: "Villas, scooters, flights, multi-currency conversion, and trip-end settlements." },
  { title: "Friends & Hangouts", desc: "Dinners, movie tickets, concerts, and splitting one bill paid by two people." },
  { title: "Office & Clubs", desc: "Team lunches, chai tabs, farewell gifts, and college fest committees." },
];

const FAQS = [
  {
    q: "How is HISSA different from a basic expense splitter?",
    a: "Beyond splitting bills, HISSA combines recurring household bills, virtual common contribution pools, personal friend-to-friend loans, payment request confirmations, travel budgets, and smart insights in one friendly place.",
  },
  {
    q: "Does HISSA hold real money in the Common Fund?",
    a: "No. HISSA's Common Fund is a transparent virtual accounting ledger so roommates and groups can track who contributed and what was spent—without HISSA acting as a wallet or bank.",
  },
  {
    q: "What happens if someone joins a flat mid-month or skips a meal?",
    a: "You can exclude absent members on any expense, use Share/Day Weight splits (like 15 days vs 30 days), or assign custom exact rupee amounts.",
  },
  {
    q: "Can I explore HISSA without creating an account?",
    a: "Yes! Click 'Explore Demo' to jump straight into a seeded demo workspace with Flat 304 roommates, a Goa trip, recurring bills, and live charts.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-[var(--bg)]/90 border-b border-[var(--border)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/">
            <HissaLogo />
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[var(--text-muted)]">
            <a href="#how-it-works" className="hover:text-[var(--text)]">How it works</a>
            <a href="#features" className="hover:text-[var(--text)]">Features</a>
            <a href="#use-cases" className="hover:text-[var(--text)]">Use cases</a>
            <a href="#pricing" className="hover:text-[var(--text)]">Pricing</a>
            <a href="#faq" className="hover:text-[var(--text)]">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-xl text-sm font-medium text-[var(--text)] hover:bg-[var(--bg-subtle)]"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white shadow-sm"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-14 sm:py-20 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--mint)] text-[var(--mint-text)] text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Built for hostels, roommates, trips &amp; everyday friends
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[var(--text)]">
              Sharing expenses should be easy.{" "}
              <span className="text-[var(--primary)]">So should friendships.</span>
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-muted)] max-w-2xl leading-relaxed">
              Track group expenses, manage contributions, request payments, and settle everything
              without awkward conversations, messy spreadsheets, or lost UPI screenshots.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-semibold shadow-sm transition-colors"
              >
                Get Started Free
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/login?demo=1"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[var(--card)] border border-[var(--border)] hover:bg-[var(--bg-subtle)] text-[var(--text)] font-semibold transition-colors"
              >
                Explore Demo
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-6 pt-2 text-xs text-[var(--text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[var(--primary)]" /> Exact integer-paise ledger
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[var(--primary)]" /> Zero hidden fees or ads
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4 text-[var(--primary)]" /> One-click demo workspace
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <LandingInteractiveDemo />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-14 px-4 sm:px-6 bg-[var(--bg-subtle)] border-y border-[var(--border)]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">How HISSA keeps everyone aligned</h2>
            <p className="text-sm text-[var(--text-muted)] mt-2">
              Record an expense in seconds and let HISSA handle the math, reminders, and settlement plan.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Create a group in seconds",
                desc: "Start a flatmate, hostel, PG, or Goa trip group and invite friends with a 1-tap code.",
              },
              {
                step: "02",
                title: "Log bills your way",
                desc: "Split equally, by exact amounts, percentages, day-weights, or even with multiple payers.",
              },
              {
                step: "03",
                title: "Settle in fewer transfers",
                desc: "See exactly who owes whom, send polite payment requests, and confirm settlements cleanly.",
              },
            ].map((item) => (
              <div key={item.step} className="surface-card p-6 space-y-3">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--mint)] text-[var(--mint-text)] font-display font-bold text-sm">
                  {item.step}
                </span>
                <h3 className="font-display font-bold text-lg">{item.title}</h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Overview */}
      <section id="features" className="py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--primary)]">
              Complete Ecosystem
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-bold mt-1">
              More than just splitting dinner bills
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="surface-card p-5 space-y-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[var(--mint)] text-[var(--mint-text)] flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-semibold text-base">{f.title}</h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Supported Use Cases */}
      <section id="use-cases" className="py-14 px-4 sm:px-6 bg-[var(--bg-subtle)] border-y border-[var(--border)]">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Built for every shared life moment</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {USE_CASES.map((u) => (
              <div key={u.title} className="surface-card p-5 flex items-start gap-3.5">
                <Users className="w-5 h-5 text-[var(--primary)] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-display font-semibold text-base">{u.title}</h3>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{u.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-16 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold">Simple, transparent plans</h2>
            <p className="text-xs text-[var(--text-muted)] mt-2">
              Core group splitting is free forever. Paid tiers below reflect proposed test pricing for upcoming premium tools.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PRICING_PLANS.map((plan) => (
              <div
                key={plan.id}
                className={`surface-card p-6 flex flex-col justify-between ${
                  plan.id === "HISSA_PLUS" ? "ring-2 ring-[var(--primary)]" : ""
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-lg">{plan.name}</h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--mint)] text-[var(--mint-text)]">
                      {plan.badge}
                    </span>
                  </div>
                  <div>
                    <p className="font-display text-3xl font-extrabold text-[var(--text)]">
                      {plan.priceMonthly}
                    </p>
                    {plan.priceYearly !== "₹0" && (
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">or {plan.priceYearly}</p>
                    )}
                    <p className="text-xs text-[var(--text-muted)] mt-2">{plan.tagline}</p>
                  </div>
                  <ul className="space-y-2 pt-2 border-t border-[var(--border)]">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-[var(--text)]">
                        <Check className="w-4 h-4 text-[var(--primary)] shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/signup"
                  className="mt-6 block text-center py-2.5 px-4 rounded-xl text-sm font-semibold bg-[var(--bg-subtle)] hover:bg-[var(--mint)] hover:text-[var(--mint-text)] border border-[var(--border)] transition-colors"
                >
                  Start with {plan.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-14 px-4 sm:px-6 bg-[var(--bg-subtle)] border-t border-[var(--border)]">
        <div className="max-w-4xl mx-auto">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-center mb-8">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item) => (
              <details key={item.q} className="surface-card p-5 group">
                <summary className="font-display font-semibold text-sm sm:text-base cursor-pointer list-none flex items-center justify-between gap-4">
                  <span>{item.q}</span>
                  <span className="text-[var(--primary)] text-lg leading-none">+</span>
                </summary>
                <p className="text-sm text-[var(--text-muted)] mt-3 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-4 sm:px-6 border-t border-[var(--border)] bg-[var(--card)]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <HissaLogo />
            <p className="text-xs text-[var(--text-muted)] mt-2 max-w-md">
              HISSA is a social group expense &amp; virtual ledger prototype. Common fund balances are
              accounting records only and do not represent funds held by HISSA.
            </p>
          </div>
          <div className="flex flex-wrap gap-5 text-xs font-medium text-[var(--text-muted)]">
            <Link href="/login" className="hover:text-[var(--text)]">Log in</Link>
            <Link href="/signup" className="hover:text-[var(--text)]">Sign up</Link>
            <Link href="/login?demo=1" className="hover:text-[var(--text)]">Explore Demo</Link>
            <a href="#pricing" className="hover:text-[var(--text)]">Pricing</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
