"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

export default function DashboardPage() {
  const { token } = useAuth();
  const [dashboard, setDashboard] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    api<Record<string, unknown>>("/admin/dashboard", {}, token)
      .then(setDashboard)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load dashboard"));
  }, [token]);

  const stats = (dashboard?.stats as Record<string, number>) || {};
  const topArticles = Array.isArray(dashboard?.top_articles) ? dashboard.top_articles : [];

  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      {!dashboard && !error && <p className="mt-4 text-zinc-500">Loading dashboard…</p>}
      {dashboard && (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Published", value: stats.articles_published },
              { label: "Drafts", value: stats.articles_draft },
              { label: "Views Today", value: stats.views_today },
              { label: "Trending Topics", value: stats.trending_topics },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <p className="text-sm text-zinc-500">{s.label}</p>
                <p className="mt-1 text-3xl font-bold">{s.value ?? 0}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <p className="text-sm text-zinc-500">RPM Estimate</p>
              <p className="mt-2 text-3xl font-bold">₹{stats.rpm_estimate ?? 0}</p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
              <p className="text-sm text-zinc-500">Top Articles</p>
              <div className="mt-4 space-y-3">
                {topArticles.length === 0 && <p className="text-sm text-zinc-400">No articles yet.</p>}
                {topArticles.slice(0, 4).map((article: { title?: string; views?: number }, index: number) => (
                  <div key={index} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
                    <div className="font-semibold">{article.title}</div>
                    <div className="mt-1 text-sm text-zinc-400">{article.views ?? 0} views</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
