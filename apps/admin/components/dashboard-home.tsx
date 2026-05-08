"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Panel } from "./ui/shell";

export function DashboardHome() {
  const [metrics, setMetrics] = useState({
    totalLeads: 0,
    hotLeads: 0,
    orders: 0,
    conversations: 0,
    conversionEstimate: 0,
  });

  useEffect(() => {
    const token = getToken();
    if (!token) {
      return;
    }
    void apiFetch<typeof metrics>("/dashboard", {}, token).then(setMetrics);
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <div className="text-xs uppercase tracking-[0.25em] text-glow">Overview</div>
        <h1 className="mt-3 text-3xl font-semibold">Revenue-focused seller cockpit</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total leads", metrics.totalLeads],
          ["Hot leads", metrics.hotLeads],
          ["Orders", metrics.orders],
          ["Conversion estimate", `${metrics.conversionEstimate}%`],
        ].map(([label, value]) => (
          <Panel key={label}>
            <div className="text-sm text-mist">{label}</div>
            <div className="mt-4 text-4xl font-semibold">{value}</div>
          </Panel>
        ))}
      </div>
      <Panel>
        <h2 className="text-xl font-semibold">MVP Flow</h2>
        <div className="mt-4 whitespace-pre-line text-sm text-mist">
          {`Telegram User
↓
Telegram Bot
↓
Backend API
↓
Seller Data Loader
↓
Gemini Sales Agent
↓
JSON Parser
↓
CRM + Lead Score Save
↓
Telegram Reply`}
        </div>
      </Panel>
    </div>
  );
}
