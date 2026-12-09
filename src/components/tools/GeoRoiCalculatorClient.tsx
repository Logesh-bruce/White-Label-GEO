"use client";

import { useState } from "react";
import { Calculator, CheckCircle2, TrendingUp } from "lucide-react";
import { ToolPitchBanner } from "@/components/ToolPitchBanner";

const AGENCY_PLAN_MONTHLY = 79;

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function GeoRoiCalculatorClient() {
  const [clientCount, setClientCount] = useState(12);
  const [monthlyRetainer, setMonthlyRetainer] = useState(1250);
  const [closeRate, setCloseRate] = useState(25);

  const projectedClients = Math.max(
    1,
    Math.round((clientCount * closeRate) / 100)
  );
  const projectedMrr = projectedClients * monthlyRetainer;
  const projectedArr = projectedMrr * 12;
  const annualPlatformCost = AGENCY_PLAN_MONTHLY * 12;
  const netAnnualProfit = projectedArr - annualPlatformCost;
  const singleClientMultiple = (monthlyRetainer / AGENCY_PLAN_MONTHLY).toFixed(
    1
  );
  const totalRoiMultiple = (projectedMrr / AGENCY_PLAN_MONTHLY).toFixed(0);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Inputs */}
        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-slate-900/50 p-6 space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Calculator className="h-4 w-4" />
            <span>Agency Inputs</span>
          </div>

          {/* Client Count */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="client-count"
                className="text-sm font-medium text-slate-200"
              >
                Current Clients / Active Prospects
              </label>
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {clientCount}
              </span>
            </div>
            <input
              id="client-count"
              type="range"
              min={1}
              max={100}
              step={1}
              value={clientCount}
              onChange={(e) => setClientCount(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>1 client</span>
              <span>50</span>
              <span>100 clients</span>
            </div>
          </div>

          {/* Monthly Retainer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="monthly-retainer"
                className="text-sm font-medium text-slate-200"
              >
                Target Monthly GEO Retainer
              </label>
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {formatUsd(monthlyRetainer)}/mo
              </span>
            </div>
            <input
              id="monthly-retainer"
              type="range"
              min={500}
              max={3000}
              step={50}
              value={monthlyRetainer}
              onChange={(e) => setMonthlyRetainer(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>$500/mo</span>
              <span>$1,750/mo</span>
              <span>$3,000/mo</span>
            </div>
          </div>

          {/* Expected Close Rate */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="close-rate"
                className="text-sm font-medium text-slate-200"
              >
                Expected Pitch Close Rate
              </label>
              <span className="font-mono text-sm font-semibold tabular-nums text-white">
                {closeRate}%
              </span>
            </div>
            <input
              id="close-rate"
              type="range"
              min={5}
              max={80}
              step={5}
              value={closeRate}
              onChange={(e) => setCloseRate(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-500">
              <span>5%</span>
              <span>40%</span>
              <span>80%</span>
            </div>
          </div>
        </div>

        {/* Outputs */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Projected Monthly Revenue
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums text-white">
                {formatUsd(projectedMrr)}
                <span className="text-sm font-normal text-slate-500">/mo</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                From{" "}
                <span className="font-semibold text-slate-200 tabular-nums">
                  {projectedClients}
                </span>{" "}
                closed GEO{" "}
                {projectedClients === 1 ? "client" : "clients"} at{" "}
                {formatUsd(monthlyRetainer)}/mo
              </p>
            </div>

            <div className="rounded-xl border border-indigo-500/30 bg-slate-900/80 p-5">
              <div className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                Projected Annual Revenue
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums text-white">
                {formatUsd(projectedArr)}
                <span className="text-sm font-normal text-slate-400">/yr</span>
              </div>
              <p className="mt-1.5 text-xs text-emerald-400 tabular-nums">
                {formatUsd(netAnnualProfit)} net after $79/mo Agency plan
              </p>
            </div>
          </div>

          {/* 1-Client Payback Callout */}
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5">
            <div className="flex items-start gap-3">
              <TrendingUp className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-white">
                  1 closed client pays for a $79/mo Agency subscription 10x+
                  over
                </h2>
                <p className="text-sm text-slate-300">
                  At your selected{" "}
                  <span className="font-semibold text-white">
                    {formatUsd(monthlyRetainer)}/mo
                  </span>{" "}
                  retainer, closing just{" "}
                  <span className="font-semibold text-white">1 client</span>{" "}
                  returns{" "}
                  <span className="font-semibold text-emerald-300 tabular-nums">
                    {singleClientMultiple}x
                  </span>{" "}
                  the $79/mo Agency subscription every month. At{" "}
                  {projectedClients}{" "}
                  {projectedClients === 1 ? "client" : "clients"}, your
                  total platform ROI is{" "}
                  <span className="font-semibold text-emerald-300 tabular-nums">
                    {totalRoiMultiple}x
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              What Agencies Bundle into a GEO Retainer
            </h3>
            <ul className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <span>White-label 100-point monthly GEO audits</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <span>/llms.txt &amp; AI crawler robots.txt setup</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <span>Organization + FAQPage JSON-LD deployment</span>
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-indigo-400" />
                <span>AI answer capsule &amp; citability optimization</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <ToolPitchBanner />
    </div>
  );
}
