"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  unit?: string;
}

function MonochromeTooltip({
  active,
  payload,
  label,
  unit = "",
}: {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
  unit?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="border border-[var(--border-strong)] bg-[var(--surface-1)] px-3 py-2 text-xs">
      {label ? <div className="font-mono-ui text-[10px] text-[var(--text-2)] mb-1">{label}</div> : null}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 font-mono-ui text-[var(--text-1)]">
          <span className="text-[var(--text-2)]">{entry.name || "Value"}</span>
          <span>
            {entry.value ?? "—"}
            {entry.unit ?? unit}
          </span>
        </div>
      ))}
    </div>
  );
}

export function MonochromeBarChart({
  data,
  xKey,
  yKey,
  name,
  unit = "",
  height = 220,
}: {
  data: Array<Record<string, unknown>>;
  xKey: string;
  yKey: string;
  name: string;
  unit?: string;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<MonochromeTooltip unit={unit} />} cursor={{ fill: "var(--surface-2)" }} />
          <Bar dataKey={yKey} name={name} fill="var(--chart-1)" radius={[2, 2, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonochromeLineChart({
  data,
  xKey,
  series,
  height = 220,
}: {
  data: Array<Record<string, unknown>>;
  xKey: string;
  series: Array<{ key: string; name: string; dashed?: boolean; muted?: boolean; unit?: string }>;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<MonochromeTooltip />} />
          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.muted ? "var(--chart-2)" : "var(--chart-1)"}
              strokeWidth={1.75}
              strokeDasharray={s.dashed ? "4 4" : undefined}
              dot={{ r: 2.5, fill: s.muted ? "var(--chart-2)" : "var(--chart-1)", strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonochromeAreaChart({
  data,
  xKey,
  yKey,
  name,
  unit = "",
  height = 220,
}: {
  data: Array<Record<string, unknown>>;
  xKey: string;
  yKey: string;
  name: string;
  unit?: string;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" vertical={false} />
          <XAxis
            dataKey={xKey}
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<MonochromeTooltip unit={unit} />} />
          <Area
            type="monotone"
            dataKey={yKey}
            name={name}
            stroke="var(--chart-1)"
            fill="var(--surface-2)"
            strokeWidth={1.75}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonochromeScatterChart({
  data,
  xKey,
  yKey,
  xLabel,
  yLabel,
  height = 200,
}: {
  data: Array<Record<string, unknown>>;
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  height?: number;
}) {
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="2 2" />
          <XAxis
            type="number"
            dataKey={xKey}
            name={xLabel}
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
          />
          <YAxis
            type="number"
            dataKey={yKey}
            name={yLabel}
            tick={{ fill: "var(--text-muted)", fontSize: 10, fontFamily: "var(--font-mono)" }}
            axisLine={false}
            tickLine={false}
          />
          <ZAxis range={[45, 45]} />
          <Tooltip content={<MonochromeTooltip />} cursor={{ strokeDasharray: "3 3" }} />
          <Scatter data={data} fill="var(--chart-1)" />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
