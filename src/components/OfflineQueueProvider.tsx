"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useToast } from "./ToastProvider";

export interface QueuedExpensePayload {
  localId: string;
  queuedAt: string;
  payload: Record<string, unknown>;
}

interface OfflineContextValue {
  isOnline: boolean;
  queue: QueuedExpensePayload[];
  enqueueExpense: (payload: Record<string, unknown>) => void;
  syncQueue: () => Promise<number>;
}

const STORAGE_KEY = "hissa_offline_expense_queue";

const OfflineContext = createContext<OfflineContextValue>({
  isOnline: true,
  queue: [],
  enqueueExpense: () => {},
  syncQueue: async () => 0,
});

export function OfflineQueueProvider({ children }: { children: React.ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [queue, setQueue] = useState<QueuedExpensePayload[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setQueue(JSON.parse(raw));
    } catch {
      // ignore storage errors
    }

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const persist = (items: QueuedExpensePayload[]) => {
    setQueue(items);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  };

  const enqueueExpense = useCallback((payload: Record<string, unknown>) => {
    const item: QueuedExpensePayload = {
      localId: `offline-${Date.now()}`,
      queuedAt: new Date().toISOString(),
      payload: { ...payload, isOfflineSynced: true },
    };
    setQueue((prev) => {
      const next = [...prev, item];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    toast("Saved offline! Will sync automatically when connected.", "info");
  }, [toast]);

  const syncQueue = useCallback(async () => {
    if (queue.length === 0) return 0;
    let syncedCount = 0;
    const remaining: QueuedExpensePayload[] = [];
    for (const item of queue) {
      try {
        const res = await fetch("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...item.payload, forceDuplicate: true }),
        });
        if (res.ok) {
          syncedCount += 1;
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    persist(remaining);
    if (syncedCount > 0) {
      toast(`Synced ${syncedCount} offline expense(s) to HISSA.`, "success");
    }
    return syncedCount;
  }, [queue, toast]);

  useEffect(() => {
    if (isOnline && queue.length > 0) {
      void syncQueue();
    }
  }, [isOnline, queue.length, syncQueue]);

  return (
    <OfflineContext.Provider value={{ isOnline, queue, enqueueExpense, syncQueue }}>
      {children}
    </OfflineContext.Provider>
  );
}

export function useOfflineQueue() {
  return useContext(OfflineContext);
}
