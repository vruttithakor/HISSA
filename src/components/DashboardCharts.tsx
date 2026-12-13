"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = ["#1F5E43", "#47B581", "#D9822B", "#2B6CB0", "#805AD5", "#0D9488", "#B83280"];

export function MonthlyTrendChart({
  data,
}: {
  data: { label: string; groupRupees: number; myShareRupees: number }[];
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              fontSize: "12px",
            }}
            formatter={(value: number, name: string) => [
              `₹${Number(value).toLocaleString("en-IN")}`,
              name === "groupRupees" ? "Group Total" : "My Share",
            ]}
          />
          <Bar dataKey="groupRupees" fill="#B3E5CB" radius={[6, 6, 0, 0]} name="groupRupees" />
          <Bar dataKey="myShareRupees" fill="#1F5E43" radius={[6, 6, 0, 0]} name="myShareRupees" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryBreakdownChart({
  data,
}: {
  data: { category: string; amountRupees: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
        Add expenses to see your category breakdown.
      </div>
    );
  }

  return (
    <div className="h-64 w-full flex flex-col sm:flex-row items-center gap-4">
      <div className="w-full sm:w-1/2 h-48 sm:h-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="amountRupees"
              nameKey="category"
              innerRadius={48}
              outerRadius={76}
              paddingAngle={3}
            >
              {data.map((_, idx) => (
                <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "var(--card)",
                border: "1px solid var(--border)",
                borderRadius: "12px",
                fontSize: "12px",
              }}
              formatter={(value: number) => [`₹${Number(value).toLocaleString("en-IN")}`, "My Share"]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="w-full sm:w-1/2 space-y-2 overflow-y-auto max-h-56 pr-1">
        {data.slice(0, 6).map((item, idx) => (
          <div key={item.category} className="flex items-center justify-between text-xs gap-2">
            <span className="inline-flex items-center gap-2 truncate">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
              />
              <span className="truncate text-[var(--text)]">{item.category}</span>
            </span>
            <span className="font-semibold tabular-nums shrink-0">
              ₹{item.amountRupees.toLocaleString("en-IN")}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CategoryComparisonChart({
  data,
}: {
  data: { category: string; thisMonthRupees: number; lastMonthRupees: number }[];
}) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
        Log expenses across months to compare category trends.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data.slice(0, 6)} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis
            dataKey="category"
            tick={{ fontSize: 10, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: string) => (v.length > 11 ? `${v.slice(0, 10)}…` : v)}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "var(--text-muted)" }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "12px",
              fontSize: "12px",
            }}
            formatter={(value: number, name: string) => [
              `₹${Number(value).toLocaleString("en-IN")}`,
              name === "thisMonthRupees" ? "This Month" : "Last Month",
            ]}
          />
          <Legend
            wrapperStyle={{ fontSize: "11px" }}
            formatter={(val) => (val === "thisMonthRupees" ? "This Month" : "Last Month")}
          />
          <Bar dataKey="lastMonthRupees" fill="#D9822B" radius={[6, 6, 0, 0]} />
          <Bar dataKey="thisMonthRupees" fill="#1F5E43" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
