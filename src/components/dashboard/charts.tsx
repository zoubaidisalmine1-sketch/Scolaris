"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";

const PRIMARY = "#4F46E5";
const PRIMARY_SOFT = "#C7D2FE";
const GRID = "#EEF0F4";
const TICK = { fill: "#6B7280", fontSize: 12 };

type TooltipProps = {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
  unit?: string;
};

function ChartTooltip({ active, payload, label, unit }: TooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border bg-card px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          {p.name} : <span className="font-medium tabular-nums text-foreground">{p.value.toLocaleString("fr-FR")}{unit ? ` ${unit}` : ""}</span>
        </p>
      ))}
    </div>
  );
}

export function EnrollmentChart({ data }: { data: { name: string; inscrits: number; capacite: number }[] }) {
  return (
    <div role="img" aria-label="Graphique en barres : élèves inscrits et capacité par classe">
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} barGap={4} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={TICK} />
          <YAxis tickLine={false} axisLine={false} allowDecimals={false} tick={TICK} />
          <Tooltip cursor={{ fill: "#F4F5F9" }} content={<ChartTooltip />} />
          <Bar dataKey="capacite" name="Capacité" fill={PRIMARY_SOFT} radius={[6, 6, 0, 0]} maxBarSize={28} />
          <Bar dataKey="inscrits" name="Inscrits" fill={PRIMARY} radius={[6, 6, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RevenueChart({ data }: { data: { name: string; montant: number }[] }) {
  return (
    <div role="img" aria-label="Graphique en aires : encaissements mensuels en dinars tunisiens">
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.22} />
              <stop offset="100%" stopColor={PRIMARY} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="name" tickLine={false} axisLine={false} tick={TICK} />
          <YAxis tickLine={false} axisLine={false} tick={TICK} tickFormatter={(v: number) => v.toLocaleString("fr-FR")} />
          <Tooltip cursor={{ stroke: PRIMARY_SOFT }} content={<ChartTooltip unit="TND" />} />
          <Area type="monotone" dataKey="montant" name="Encaissé" stroke={PRIMARY} strokeWidth={2} fill="url(#revenueFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
