"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

type DiscoverRanking = {
  position: number;
  article_id: number;
  title?: string | null;
  slug?: string | null;
  views: number;
  impressions: number;
  clicks: number;
  ctr: number;
  published_at?: string | null;
};

type DiscoverSummary = {
  impressions: number;
  clicks: number;
  ctr: number;
  rankings: DiscoverRanking[];
};

type AffiliateSummary = {
  total_clicks: number;
  total_impressions: number;
  total_conversions: number;
  conversion_rate: number;
  estimated_revenue_inr: number;
  affiliate_rpm: number;
  placement_attribution: {
    placement: string;
    impressions: number;
    clicks: number;
    ctr: number;
    revenue_inr: number;
  }[];
};

export default function DiscoverPerformancePage() {
  const { token } = useAuth();
  const [discover, setDiscover] = useState<DiscoverSummary | null>(null);
  const [affiliate, setAffiliate] = useState<AffiliateSummary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    Promise.all([
      api<{ data: DiscoverSummary }>("/admin/analytics/discover-summary", {}, token),
      api<{ data: AffiliateSummary }>("/admin/analytics/affiliate-summary", {}, token),
    ])
      .then(([discoverResponse, affiliateResponse]) => {
        setDiscover(discoverResponse.data);
        setAffiliate(affiliateResponse.data);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load Discover performance"));
  }, [token]);

  const cards = [
    { label: "Discover Impressions", value: discover?.impressions ?? 0 },
    { label: "Discover Clicks", value: discover?.clicks ?? 0 },
    { label: "Discover CTR", value: `${discover?.ctr ?? 0}%` },
    { label: "Affiliate RPM", value: `₹${affiliate?.affiliate_rpm ?? 0}` },
  ];

  return (
    <main className="p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.24em] text-orange-400">Phase 4 dashboard</p>
          <h1 className="mt-2 text-3xl font-bold">Discover Performance</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
            Rank articles by Discover impressions, clicks, CTR, and monetization attribution.
          </p>
        </div>
      </div>

      {error && <p className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>}
      {!discover && !error && <p className="mt-6 text-sm text-zinc-500">Loading performance data...</p>}

      {discover && (
        <>
          <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <div key={card.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <p className="text-sm text-zinc-500">{card.label}</p>
                <p className="mt-2 text-3xl font-bold">{card.value}</p>
              </div>
            ))}
          </section>

          <section className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <h2 className="text-xl font-semibold">Article Ranking</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-[0.18em] text-zinc-500">
                    <tr>
                      <th className="py-3 pr-4">Rank</th>
                      <th className="py-3 pr-4">Article</th>
                      <th className="py-3 pr-4 text-right">Impressions</th>
                      <th className="py-3 pr-4 text-right">Clicks</th>
                      <th className="py-3 pr-4 text-right">CTR</th>
                      <th className="py-3 text-right">Views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {discover.rankings.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-zinc-500">No Discover events yet.</td>
                      </tr>
                    )}
                    {discover.rankings.map((row) => (
                      <tr key={`${row.article_id}-${row.position}`} className="border-t border-zinc-800">
                        <td className="py-4 pr-4 font-semibold text-orange-300">#{row.position}</td>
                        <td className="py-4 pr-4">
                          <div className="font-medium text-white">{row.title || `Article ${row.article_id}`}</div>
                          <div className="mt-1 text-xs text-zinc-500">{row.slug}</div>
                        </td>
                        <td className="py-4 pr-4 text-right">{row.impressions}</td>
                        <td className="py-4 pr-4 text-right">{row.clicks}</td>
                        <td className="py-4 pr-4 text-right">{row.ctr}%</td>
                        <td className="py-4 text-right">{row.views}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <aside className="space-y-6">
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <h2 className="text-xl font-semibold">Affiliate Attribution</h2>
                <div className="mt-4 grid gap-3 text-sm">
                  <div className="rounded-lg bg-zinc-950 p-4">
                    <p className="text-zinc-500">Clicks / Conversions</p>
                    <p className="mt-1 text-2xl font-bold">{affiliate?.total_clicks ?? 0} / {affiliate?.total_conversions ?? 0}</p>
                  </div>
                  <div className="rounded-lg bg-zinc-950 p-4">
                    <p className="text-zinc-500">Revenue</p>
                    <p className="mt-1 text-2xl font-bold">₹{affiliate?.estimated_revenue_inr ?? 0}</p>
                  </div>
                  <div className="rounded-lg bg-zinc-950 p-4">
                    <p className="text-zinc-500">Conversion Rate</p>
                    <p className="mt-1 text-2xl font-bold">{affiliate?.conversion_rate ?? 0}%</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <h2 className="text-xl font-semibold">Top Placements</h2>
                <div className="mt-4 space-y-3">
                  {(affiliate?.placement_attribution ?? []).length === 0 && (
                    <p className="text-sm text-zinc-500">No placement events yet.</p>
                  )}
                  {(affiliate?.placement_attribution ?? []).slice(0, 5).map((row) => (
                    <div key={row.placement} className="rounded-lg bg-zinc-950 p-4 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-white">{row.placement}</span>
                        <span className="text-orange-300">{row.ctr}% CTR</span>
                      </div>
                      <p className="mt-2 text-zinc-500">{row.clicks} clicks from {row.impressions} impressions</p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        </>
      )}
    </main>
  );
}
