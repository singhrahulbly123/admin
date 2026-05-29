"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

type TrendTopic = {
  title: string;
  trend_score?: number;
  seo_value?: number;
  virality_score?: number;
  rpm_potential?: number;
  recommended_angle?: string;
  locale?: string;
};

type Article = {
  id: number;
  title: string;
  slug: string;
  status: string;
  locale: string;
  published_at?: string;
};

const demoTopics: TrendTopic[] = [
  {
    title: "Wall Street AI Tech Stocks: Next 7 Days Outlook",
    trend_score: 95,
    seo_value: 92,
    virality_score: 85,
    rpm_potential: 450,
    recommended_angle: "Analyze AI impact on US enterprise software stocks",
    locale: "en",
  },
  {
    title: "London Fintech Regulations and Crypto Impacts",
    trend_score: 89,
    seo_value: 88,
    virality_score: 82,
    rpm_potential: 390,
    recommended_angle: "Explain new UK crypto regulations for institutional investors",
    locale: "en",
  },
  {
    title: "US Federal Reserve Rates and Real Estate Market Shifts",
    trend_score: 91,
    seo_value: 89,
    virality_score: 75,
    rpm_potential: 410,
    recommended_angle: "Data-driven housing market predictions for high-net-worth buyers",
    locale: "en",
  },
];

export default function AiWorkspacePage() {
  const { token } = useAuth();
  const [topic, setTopic] = useState("Global AI regulations affecting US tech stocks");
  const [sources, setSources] = useState("#Finance,#TechNews,#USMarket,https://feeds.bloomberg.com/markets/news.rss");
  const [topics, setTopics] = useState<TrendTopic[]>([]);
  const [draft, setDraft] = useState<Record<string, unknown> | null>(null);
  const [article, setArticle] = useState<Article | null>(null);
  const [seoResult, setSeoResult] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [trendLoading, setTrendLoading] = useState(false);
  const [seoLoading, setSeoLoading] = useState(false);
  const [publishLoading, setPublishLoading] = useState(false);
  const [workflowMessage, setWorkflowMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [providersLoading, setProvidersLoading] = useState(false);
  const [providerHealth, setProviderHealth] = useState<
    Record<string, { ok: boolean; error?: string; key_configured?: boolean }> | null
  >(null);
  const [incompleteDraftError, setIncompleteDraftError] = useState(false);
  const missingApiKey = errorMessage?.includes('API_KEY_NOT_SET');


  async function detectTrends() {
    if (!token) return;
    setTrendLoading(true);
    setTopics([]);
    try {
      const res = await api<{ topics: TrendTopic[] }>(
        "/admin/ai/detect-trends",
        { method: "POST", body: JSON.stringify({ sources: sources ? sources.split(",").map((item) => item.trim()) : [] }) },
        token
      );
      setTopics(res.topics || []);
    } finally {
      setTrendLoading(false);
    }
  }

  async function generateDraft(save = false) {
    if (!token || !topic) return;
    setLoading(true);
    setWorkflowMessage(null);
    setErrorMessage(null);
    setDraft(null);
    setArticle(null);
    setSeoResult(null);
    setIncompleteDraftError(false);

    try {
      // If user asked to save, ensure at least one provider is available first.
      if (save) {
        const ok = await checkProvidersStatus();
        if (!ok) {
          setLoading(false);
          setErrorMessage('Cannot save draft: no AI provider keys available. Please add keys in Settings or re-check.');
          return;
        }
      }

      const res = await api<{ draft: Record<string, unknown>; article?: Article }>(
        "/admin/ai/generate-draft",
        {
          method: "POST",
          body: JSON.stringify({
            topic,
            locale: "en",
            content_type: "news",
            save_as_article: save,
            status: save ? "draft" : undefined,
          }),
        },
        token
      );

      if (!res.draft) {
        throw new Error("Draft generation failed: no draft returned from server.");
      }

      setDraft(res.draft);
      if (res.article) {
        setArticle(res.article);
        setWorkflowMessage('Draft generated and saved successfully.');
      } else {
        setWorkflowMessage('Draft generated successfully.');
      }
    } catch (error) {
      console.error(error);
      const msg = error instanceof Error ? error.message : 'Draft generation failed.';
      // Detect incomplete draft message from backend and surface clearer UI
      if (msg.toLowerCase().includes('incomplete draft')) {
        setIncompleteDraftError(true);
        setErrorMessage('Draft generation failed: AI returned incomplete draft (missing body). Try re-checking API keys or try again.');
      } else {
        setErrorMessage(`Draft generation failed: ${msg}`);
      }
    } finally {
      setLoading(false);
    }
  }

  async function checkProvidersStatus() {
    if (!token) return false;
    setProvidersLoading(true);
    try {
      const res = await api<{ providers: Record<string, { ok: boolean; error?: string }> }>('/admin/ai/providers/status', { method: 'GET' }, token);
      const providers = res.providers || {};
      setProviderHealth(providers);
      const anyOk = Object.entries(providers).some(([name, provider]) => name !== 'elevenlabs' && provider.ok === true);
      if (anyOk) {
        setErrorMessage(null);
        setWorkflowMessage('API keys detected. You can generate drafts now.');
      } else {
        setWorkflowMessage(null);
        setErrorMessage((prev) => prev ?? 'AI provider API key not found.');
      }
      return anyOk;
    } catch (e) {
      console.error(e);
      setErrorMessage('Unable to check provider status.');
      setProviderHealth(null);
      return false;
    } finally {
      setProvidersLoading(false);
    }
  }

  async function optimizeSeo() {
    if (!article) return;
    if (!token) return;
    setSeoLoading(true);
    setWorkflowMessage(null);
    try {
      const res = await api<{ seo: Record<string, unknown>; schema: Record<string, unknown> }>(
        "/admin/ai/optimize-seo",
        {
          method: "POST",
          body: JSON.stringify({ article_id: article.id }),
        },
        token
      );
      setSeoResult(res.seo);
      setWorkflowMessage('SEO optimization completed. You can now review or publish the article.');
    } finally {
      setSeoLoading(false);
    }
  }

  async function publishArticle() {
    if (!article) return;
    if (!token) return;
    setPublishLoading(true);
    setWorkflowMessage(null);

    try {
      await api(`/admin/articles/${article.id}/publish`, { method: "POST" }, token);
      setArticle({ ...article, status: 'published', published_at: new Date().toISOString() });
      setWorkflowMessage('Article published successfully.');
    } catch {
      setWorkflowMessage('Publish failed. Please review the article and try again.');
    } finally {
      setPublishLoading(false);
    }
  }

  return (
    <main className="p-8">
      <h1 className="text-3xl font-bold text-emerald-400">Trend Intelligence Module</h1>
      <p className="mt-1 text-zinc-500">Global trend detection for high-CPM USA and UK markets, draft generation, review, SEO optimization, publish.</p>

      <section className="mt-8 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">High-CPM Trend Engine (USA/UK)</h2>
          <p className="mt-2 text-sm text-zinc-400">Fetch high-revenue trending topics from US/UK signals to maximize global RPM.</p>
          <textarea
            className="mt-4 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-white"
            rows={3}
            placeholder="Optional comma-separated sources / RSS URLs / hashtags"
            value={sources}
            onChange={(e) => setSources(e.target.value)}
          />
          <button
            onClick={detectTrends}
            disabled={trendLoading}
            className="mt-4 rounded-2xl bg-orange-500 px-5 py-2 font-semibold disabled:opacity-50"
          >
            {trendLoading ? "Detecting..." : "Detect Trends"}
          </button>

          {topics.length > 0 ? (
            <div className="mt-6 space-y-4">
              <h3 className="text-lg font-semibold">Trend Topics</h3>
              {topics.map((item, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setTopic(item.title)}
                  className="w-full rounded-2xl border border-zinc-700 bg-zinc-900 p-4 text-left transition hover:border-orange-400"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{item.title}</span>
                    <span className="text-xs text-zinc-400">{item.locale || 'hi'}</span>
                  </div>
                  <p className="mt-2 text-sm text-zinc-400">{item.recommended_angle || 'Generate a review draft or summary.'}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-zinc-300">
                    <span className="rounded-full bg-zinc-800 px-2 py-1">Trend {item.trend_score ?? 0}</span>
                    <span className="rounded-full bg-zinc-800 px-2 py-1">SEO {item.seo_value ?? 0}</span>
                    <span className="rounded-full bg-zinc-800 px-2 py-1">Viral {item.virality_score ?? 0}</span>
                    <span className="rounded-full bg-emerald-500/20 text-emerald-300 px-2 py-1">Est. RPM ${item.rpm_potential ?? 0}</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-6 space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <h3 className="text-lg font-semibold">Demo Topics</h3>
              <p className="text-sm text-zinc-400">Here are some high-CPM demo topics for preview and draft generation.</p>
              <div className="mt-4 space-y-3">
                {demoTopics.map((item, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setTopic(item.title)}
                    className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 p-4 text-left transition hover:border-orange-400"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{item.title}</span>
                      <span className="text-xs text-zinc-400">{item.locale || 'hi'}</span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-400">{item.recommended_angle}</p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">AI Draft</h2>
          <p className="mt-2 text-sm text-zinc-400">Enter a trend or topic and create a review-ready draft instantly.</p>
          <div className="mt-4 flex gap-2">
            <input
              className="flex-1 rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3"
              placeholder="Enter topic or trend..."
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => generateDraft(false)}
              disabled={loading}
              className="rounded-2xl bg-zinc-800 px-5 py-2 font-semibold text-white disabled:opacity-50"
            >
              {loading ? "Working..." : "Generate Draft"}
            </button>
            <button
              type="button"
              onClick={() => generateDraft(true)}
              disabled={loading || !topic}
              className="rounded-2xl bg-orange-500 px-5 py-2 font-semibold disabled:opacity-50"
            >
              {loading ? "Saving..." : "Generate + Save Draft"}
            </button>
          </div>

          {errorMessage && (
            <div className="mt-4 space-y-2">
              <p className="text-sm text-red-400">{errorMessage}</p>

              {incompleteDraftError && (
                <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-3 text-sm text-orange-200">
                  <p>AI ने incomplete draft लौटाया (body missing). कारण आमतौर पर provider API key नहीं होना या provider ने response नहीं दिया.</p>
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <button onClick={checkProvidersStatus} disabled={providersLoading} className="rounded-2xl bg-zinc-800 px-4 py-2 font-semibold disabled:opacity-50">
                      {providersLoading ? 'Checking...' : 'Re-check API keys'}
                    </button>
                    <a href="/settings" className="inline-flex items-center rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-orange-400">Open Settings</a>
                  </div>
                </div>
              )}

              {missingApiKey && (
                <div className="rounded-2xl border border-orange-500/20 bg-orange-500/5 p-3 text-sm text-orange-200">
                  <p>AI provider API key not found. Please add OPENAI_API_KEY, GEMINI_API_KEY, or GROQ_API_KEY in <a href="/settings" className="font-semibold text-white underline">Settings</a>.</p>
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <button onClick={checkProvidersStatus} disabled={providersLoading} className="rounded-2xl bg-zinc-800 px-4 py-2 font-semibold disabled:opacity-50">
                      {providersLoading ? 'Checking...' : 'Re-check API keys'}
                    </button>
                    <a href="/settings" className="inline-flex items-center rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-orange-400">Open Settings</a>
                  </div>
                </div>
              )}

              {providerHealth && (
                <div className="rounded-2xl border border-zinc-700 bg-zinc-900 p-3 text-sm text-zinc-200">
                  <p className="font-semibold">Provider status:</p>
                  <ul className="mt-2 space-y-2">
                    {Object.entries(providerHealth).map(([name, status]) => (
                      <li key={name} className="flex flex-col gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
                        <span className="font-medium">{name}</span>
                        <span className={status.ok ? 'text-emerald-300' : 'text-orange-300'}>
                          {status.ok ? 'OK' : 'Failed'}
                          {status.key_configured === false ? ' (key missing)' : status.key_configured ? ' (key set)' : ''}
                        </span>
                        {!status.ok && status.error && (
                          <span className="text-xs leading-relaxed text-zinc-400">{status.error}</span>
                        )}
                        {!status.ok && name === 'groq' && (
                          <span className="text-xs text-emerald-400/80">Draft generation Groq से भी चल सकता है अगर यह OK है।</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
          {workflowMessage && (
            <p className="mt-4 text-sm text-emerald-300">{workflowMessage}</p>
          )}

          {article && (
            <div className="mt-6 rounded-2xl border border-orange-500/20 bg-orange-500/5 p-4">
              <h3 className="font-semibold">Article saved</h3>
              <p className="mt-2 text-sm text-zinc-300">ID {article.id} · {article.status} · {article.locale}</p>
              <p className="mt-1 text-sm text-zinc-300">Slug: {article.slug}</p>
              <button
                onClick={optimizeSeo}
                disabled={seoLoading}
                className="mt-4 rounded-2xl bg-orange-500 px-4 py-2 font-semibold disabled:opacity-50"
              >
                {seoLoading ? "Optimizing..." : "Optimize SEO"}
              </button>
            </div>
          )}

          {seoResult && (
            <div className="mt-6 rounded-2xl border border-zinc-700 bg-zinc-900 p-4">
              <h3 className="font-semibold">SEO Suggestions</h3>
              <pre className="mt-3 overflow-auto text-xs text-zinc-300">{JSON.stringify(seoResult, null, 2)}</pre>
            </div>
          )}

          <div className="mt-6 rounded-3xl border border-orange-500/20 bg-orange-500/5 p-4">
            <h3 className="text-lg font-semibold">Human Review → SEO → Publish</h3>
            <p className="mt-2 text-sm text-zinc-400">
              Use the workflow card to move AI drafts into editorial review, optimize metadata, and publish only when the article is ready.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-1">
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="text-xs uppercase text-zinc-500">1. Human Review</p>
                <p className="mt-2 text-sm text-zinc-300">Edit the draft in the Articles CMS and validate facts.</p>
                <Link href="/articles?status=review" className="mt-4 inline-flex rounded-full bg-zinc-800 px-3 py-2 text-sm text-orange-400 hover:bg-zinc-700">
                  Review Queue
                </Link>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="text-xs uppercase text-zinc-500">2. SEO Optimization</p>
                <p className="mt-2 text-sm text-zinc-300">Apply AI SEO suggestions and internal link guidance.</p>
                <button
                  onClick={optimizeSeo}
                  disabled={!article || seoLoading}
                  className="mt-4 inline-flex rounded-full bg-orange-500 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {seoLoading ? 'Optimizing...' : 'Run SEO'}
                </button>
              </div>
              <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
                <p className="text-xs uppercase text-zinc-500">3. Publish</p>
                <p className="mt-2 text-sm text-zinc-300">Publish the article when the draft and SEO are ready.</p>
                <button
                  onClick={publishArticle}
                  disabled={!article || publishLoading || article?.status === 'published'}
                  className="mt-4 inline-flex rounded-full bg-green-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {publishLoading ? 'Publishing...' : article?.status === 'published' ? 'Published' : 'Publish'}
                </button>
              </div>
            </div>
            {workflowMessage && <p className="mt-4 text-sm text-zinc-300">{workflowMessage}</p>}
          </div>
        </div>
      </section>

      {(draft || article) && (
        <section className="mt-8 rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Draft Output</h2>
          <p className="mt-2 text-sm text-zinc-400">Review the AI-generated content and confirm the next publish step.</p>
          <pre className="mt-4 overflow-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-4 text-xs">
            {JSON.stringify({ draft, article }, null, 2)}
          </pre>
        </section>
      )}
    </main>
  );
}
