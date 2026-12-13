"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  Bot,
  CalendarClock,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Moon,
  PiggyBank,
  Plane,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  Sun,
  Users,
  WifiOff,
  RefreshCw,
} from "lucide-react";
import { HissaLogo } from "./HissaLogo";
import { Avatar, Button } from "./ui/Primitives";
import { useTheme } from "./ThemeProvider";
import { useOfflineQueue } from "./OfflineQueueProvider";
import { QuickAddExpenseModal, SimpleGroupOption } from "./QuickAddExpenseModal";

interface NavUser {
  id: string;
  name: string;
  email: string;
  avatarColor: string;
  plan?: string;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/groups", label: "Groups", icon: Users },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/requests", label: "Requests", icon: ArrowLeftRight },
  { href: "/lending", label: "Lending", icon: HandCoins },
  { href: "/funds", label: "Common Funds", icon: PiggyBank },
  { href: "/recurring", label: "Recurring", icon: CalendarClock },
  { href: "/travel", label: "Travel", icon: Plane },
  { href: "/insights", label: "AI Insights", icon: Sparkles },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({
  user,
  children,
  onExpenseCreated,
}: {
  user: NavUser;
  children: React.ReactNode;
  onExpenseCreated?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggleTheme } = useTheme();
  const { isOnline, queue, syncQueue } = useOfflineQueue();

  const [addOpen, setAddOpen] = useState(false);
  const [groupOptions, setGroupOptions] = useState<SimpleGroupOption[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<
    { id: string; title: string; message: string; linkUrl: string | null; isRead: boolean; createdAt: string }[]
  >([]);

  const loadShellData = async () => {
    try {
      const [gRes, nRes] = await Promise.all([fetch("/api/dashboard"), fetch("/api/notifications")]);
      if (gRes.ok) {
        const d = await gRes.json();
        // Fetch member lists for each group
        const detailedGroups = await Promise.all(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (d.groups || []).map(async (g: any) => {
            const res = await fetch(`/api/groups/${g.id}`);
            if (!res.ok) return { id: g.id, name: g.name, type: g.type, members: [] };
            const ledger = await res.json();
            return {
              id: g.id,
              name: g.name,
              type: g.type,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: (ledger.group?.members || []).filter((m: any) => m.isActive).map((m: any) => m.user),
            };
          })
        );
        setGroupOptions(detailedGroups);
      }
      if (nRes.ok) {
        const nData = await nRes.json();
        setNotifications(nData.notifications || []);
      }
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void loadShellData();
  }, [pathname]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    await fetch("/api/notifications", { method: "PATCH", body: JSON.stringify({}) });
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[var(--border)] bg-[var(--card)] z-30">
        <div className="p-5 border-b border-[var(--border)]">
          <Link href="/dashboard">
            <HissaLogo />
          </Link>
        </div>

        <div className="p-4">
          <Button onClick={() => setAddOpen(true)} className="w-full justify-center">
            <Plus className="w-4 h-4" />
            Add Expense
          </Button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[var(--mint)] text-[var(--mint-text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border)] space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <Avatar name={user.name} color={user.avatarColor} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold truncate">{user.name}</p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-red-600 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-screen pb-20 md:pb-8">
        {/* Top Header */}
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--bg)]/85 border-b border-[var(--border)] px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 md:hidden">
            <Link href="/dashboard">
              <HissaLogo size={30} showWordmark={false} />
            </Link>
            <span className="font-display font-bold text-base">HISSA</span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-[var(--text-muted)]">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-medium">
                <WifiOff className="w-3.5 h-3.5" />
                Offline mode — expenses queue locally
              </span>
            )}
            {queue.length > 0 && (
              <button
                onClick={() => void syncQueue()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--mint)] text-[var(--mint-text)] font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync {queue.length} queued
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto relative">
            <Button
              size="sm"
              onClick={() => setAddOpen(true)}
              className="md:hidden"
            >
              <Plus className="w-4 h-4" />
              Expense
            </Button>

            <button
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="p-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setNotifOpen(!notifOpen)}
              aria-label="Notifications"
              className="relative p-2 rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 surface-card p-3 shadow-xl z-40">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                  <span className="text-xs font-semibold">Notifications</span>
                  <button onClick={markAllRead} className="text-[11px] text-[var(--primary)] hover:underline">
                    Mark all read
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border)]">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[var(--text-muted)]">You&apos;re all caught up!</p>
                  ) : (
                    notifications.slice(0, 8).map((n) => (
                      <Link
                        key={n.id}
                        href={n.linkUrl || "/dashboard"}
                        onClick={() => setNotifOpen(false)}
                        className={`block py-2.5 px-1 text-xs hover:bg-[var(--bg-subtle)] rounded-lg ${
                          n.isRead ? "opacity-70" : "font-medium"
                        }`}
                      >
                        <p className="text-[var(--text)]">{n.title}</p>
                        <p className="text-[var(--text-muted)] mt-0.5 leading-snug">{n.message}</p>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--card)] border-t border-[var(--border)] px-2 py-1.5 flex items-center justify-around">
        {[
          { href: "/dashboard", label: "Home", icon: LayoutDashboard },
          { href: "/groups", label: "Groups", icon: Users },
          { href: "/expenses", label: "Expenses", icon: Receipt },
          { href: "/requests", label: "Requests", icon: ArrowLeftRight },
          { href: "/settings", label: "More", icon: Settings },
        ].map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[11px] font-medium ${
                active ? "text-[var(--primary)]" : "text-[var(--text-muted)]"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <QuickAddExpenseModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        groups={groupOptions}
        currentUserId={user.id}
        onSaved={() => {
          onExpenseCreated?.();
          router.refresh();
        }}
      />
    </div>
  );
}
