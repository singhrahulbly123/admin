"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

type ApiPage<T> = { data: T[] };

type AiTool = {
  id: number;
  name: string;
  slug: string;
  category: string;
  tagline?: string | null;
  description?: string | null;
  website_url?: string | null;
  affiliate_url?: string | null;
  pricing?: string | null;
  best_for?: string[];
  pros?: string[];
  cons?: string[];
  alternatives?: string[];
  rating?: number;
  is_featured?: boolean;
  is_active?: boolean;
};

type PromptTemplate = {
  id: number;
  title: string;
  slug: string;
  category: string;
  audience?: string | null;
  language?: string | null;
  use_case?: string | null;
  prompt: string;
  tags?: string[];
  is_featured?: boolean;
  is_active?: boolean;
};

type DailyBrief = {
  id: number;
  title: string;
  slug: string;
  summary?: string | null;
  key_updates?: string[];
  tool_of_day?: { name?: string; url?: string; reason?: string } | null;
  prompts?: string[];
  impact_india?: string | null;
  cta_label?: string | null;
  cta_url?: string | null;
  status?: string;
  published_at?: string | null;
};

type AiComparison = {
  id: number;
  title: string;
  slug: string;
  category: string;
  tool_a: string;
  tool_b: string;
  winner?: string | null;
  status?: string;
};

type ReelStatus = {
  job_id: string;
  status: string;
  source_type?: string;
  source_id?: number;
  platform?: string;
  script_path?: string;
  subtitle_path?: string | null;
  audio_path?: string | null;
  output?: string;
  output_type?: string;
  error?: string;
};

const emptyTool = {
  name: "",
  category: "AI Writing",
  tagline: "",
  description: "",
  website_url: "",
  affiliate_url: "",
  pricing: "Free + paid",
  best_for: "",
  pros: "",
  cons: "",
  alternatives: "",
  use_cases: "",
  faqs: "",
  seo_title: "",
  seo_description: "",
  rating: "4.5",
  is_featured: true,
  is_active: true,
};

const emptyPrompt = {
  title: "",
  category: "YouTube",
  audience: "Creators",
  language: "hinglish",
  use_case: "",
  prompt: "",
  tags: "",
  is_featured: true,
  is_active: true,
};

const emptyBrief = {
  title: "",
  summary: "",
  key_updates: "",
  tool_name: "",
  tool_url: "",
  tool_reason: "",
  prompts: "",
  impact_india: "",
  cta_label: "Read full brief",
  cta_url: "/daily-ai-brief",
  status: "published",
};

const emptyComparison = {
  title: "",
  category: "AI Tools",
  tool_a: "ChatGPT",
  tool_b: "Gemini",
  summary: "",
  winner: "",
  best_for: "",
  scorecard: "",
  pros_cons: "",
  faqs: "",
  cta_label: "Compare tools",
  cta_url: "/ai-tools",
  is_featured: true,
  status: "published",
};

function lines(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export default function GrowthPage() {
  const { token, ready } = useAuth();
  const [tools, setTools] = useState<AiTool[]>([]);
  const [prompts, setPrompts] = useState<PromptTemplate[]>([]);
  const [briefs, setBriefs] = useState<DailyBrief[]>([]);
  const [comparisons, setComparisons] = useState<AiComparison[]>([]);
  const [toolForm, setToolForm] = useState(emptyTool);
  const [promptForm, setPromptForm] = useState(emptyPrompt);
  const [briefForm, setBriefForm] = useState(emptyBrief);
  const [comparisonForm, setComparisonForm] = useState(emptyComparison);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reelLoading, setReelLoading] = useState<string | null>(null);
  const [reelStatus, setReelStatus] = useState<ReelStatus | null>(null);

  useEffect(() => {
    if (ready && token) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token]);

  async function loadAll() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [toolRes, promptRes, briefRes, comparisonRes] = await Promise.all([
        api<ApiPage<AiTool>>("/admin/growth/ai-tools", {}, token),
        api<ApiPage<PromptTemplate>>("/admin/growth/prompts", {}, token),
        api<ApiPage<DailyBrief>>("/admin/growth/daily-briefs", {}, token),
        api<ApiPage<AiComparison>>("/admin/growth/comparisons", {}, token),
      ]);
      setTools(toolRes.data || []);
      setPrompts(promptRes.data || []);
      setBriefs(briefRes.data || []);
      setComparisons(comparisonRes.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load growth content.");
    } finally {
      setLoading(false);
    }
  }

  async function saveTool() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/growth/ai-tools", {
        method: "POST",
        body: JSON.stringify({
          ...toolForm,
          rating: Number(toolForm.rating || 4.5),
          best_for: lines(toolForm.best_for),
          pros: lines(toolForm.pros),
          cons: lines(toolForm.cons),
          alternatives: lines(toolForm.alternatives),
          use_cases: lines(toolForm.use_cases),
          faqs: lines(toolForm.faqs).map((line) => {
            const [question, answer] = line.split("|").map((part) => part?.trim());
            return { question, answer };
          }),
          seo_title: toolForm.seo_title,
          seo_description: toolForm.seo_description,
          published_at: new Date().toISOString(),
        }),
      }, token);
      setToolForm(emptyTool);
      setMessage("AI tool saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save tool.");
    }
  }

  async function savePrompt() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/growth/prompts", {
        method: "POST",
        body: JSON.stringify({
          ...promptForm,
          tags: lines(promptForm.tags),
          published_at: new Date().toISOString(),
        }),
      }, token);
      setPromptForm(emptyPrompt);
      setMessage("Prompt saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save prompt.");
    }
  }

  async function saveBrief() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/growth/daily-briefs", {
        method: "POST",
        body: JSON.stringify({
          title: briefForm.title,
          summary: briefForm.summary,
          key_updates: lines(briefForm.key_updates),
          tool_of_day: { name: briefForm.tool_name, url: briefForm.tool_url, reason: briefForm.tool_reason },
          prompts: lines(briefForm.prompts),
          impact_india: briefForm.impact_india,
          cta_label: briefForm.cta_label,
          cta_url: briefForm.cta_url,
          status: briefForm.status,
          published_at: new Date().toISOString(),
        }),
      }, token);
      setBriefForm(emptyBrief);
      setMessage("Daily brief saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save brief.");
    }
  }

  async function saveComparison() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/growth/comparisons", {
        method: "POST",
        body: JSON.stringify({
          title: comparisonForm.title,
          category: comparisonForm.category,
          tool_a: comparisonForm.tool_a,
          tool_b: comparisonForm.tool_b,
          summary: comparisonForm.summary,
          winner: comparisonForm.winner,
          best_for: lines(comparisonForm.best_for),
          scorecard: lines(comparisonForm.scorecard).map((line) => {
            const [label, a, b] = line.split("|").map((part) => part?.trim());
            return { label, a, b };
          }),
          pros_cons: lines(comparisonForm.pros_cons),
          faqs: lines(comparisonForm.faqs).map((line) => {
            const [question, answer] = line.split("|").map((part) => part?.trim());
            return { question, answer };
          }),
          cta_label: comparisonForm.cta_label,
          cta_url: comparisonForm.cta_url,
          is_featured: comparisonForm.is_featured,
          status: comparisonForm.status,
          published_at: new Date().toISOString(),
        }),
      }, token);
      setComparisonForm(emptyComparison);
      setMessage("Comparison saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save comparison.");
    }
  }

  async function generateGrowthReel(path: string, key: string) {
    if (!token) return;
    setMessage(null);
    setError(null);
    setReelLoading(key);
    try {
      const response = await api<{ data: ReelStatus }>(path, {
        method: "POST",
        body: JSON.stringify({
          platform: "instagram_reel",
          voice: "hi-IN-Standard-A",
          include_subtitles: true,
        }),
      }, token);
      setReelStatus(response.data);
      setMessage(`Reel queued: ${response.data.job_id}`);
      window.setTimeout(() => pollReel(response.data.job_id), 1400);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to queue reel.");
    } finally {
      setReelLoading(null);
    }
  }

  async function pollReel(jobId: string) {
    if (!token) return;
    try {
      const response = await api<{ data: ReelStatus }>(`/admin/growth/reels/${jobId}`, {}, token);
      setReelStatus(response.data);
      if (response.data.status === "queued" || response.data.status === "processing") {
        window.setTimeout(() => pollReel(jobId), 2000);
      }
    } catch {
      // status file may not be available immediately
    }
  }

  function storageUrl(path?: string | null) {
    if (!path) return "";
    const normalized = path.replace(/^public\//, "");
    const base = process.env.NEXT_PUBLIC_STORAGE_URL || "http://localhost:8000/storage";
    return `${base}/${normalized}`;
  }

  return (
    <main className="p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Growth Hub</h1>
          <p className="mt-2 text-sm text-zinc-400">Manage AI tools, prompt templates, and daily briefs for SEO, shares, and repeat traffic.</p>
        </div>
        <button onClick={loadAll} className="rounded-2xl border border-zinc-700 px-4 py-2 text-sm text-zinc-200 disabled:opacity-50" disabled={loading}>
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {message && <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{message}</div>}
      {error && <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>}

      <section className="mt-8 grid gap-6 xl:grid-cols-4">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">AI Tools Directory</h2>
          <Field label="Tool name" value={toolForm.name} onChange={(name) => setToolForm({ ...toolForm, name })} />
          <Field label="Category" value={toolForm.category} onChange={(category) => setToolForm({ ...toolForm, category })} />
          <Field label="Tagline" value={toolForm.tagline} onChange={(tagline) => setToolForm({ ...toolForm, tagline })} />
          <TextArea label="Description" value={toolForm.description} onChange={(description) => setToolForm({ ...toolForm, description })} />
          <Field label="Website URL" value={toolForm.website_url} onChange={(website_url) => setToolForm({ ...toolForm, website_url })} />
          <Field label="Affiliate URL" value={toolForm.affiliate_url} onChange={(affiliate_url) => setToolForm({ ...toolForm, affiliate_url })} />
          <Field label="Pricing" value={toolForm.pricing} onChange={(pricing) => setToolForm({ ...toolForm, pricing })} />
          <Field label="Rating" value={toolForm.rating} onChange={(rating) => setToolForm({ ...toolForm, rating })} />
          <TextArea label="Best for, one per line" value={toolForm.best_for} onChange={(best_for) => setToolForm({ ...toolForm, best_for })} />
          <TextArea label="Pros, one per line" value={toolForm.pros} onChange={(pros) => setToolForm({ ...toolForm, pros })} />
          <TextArea label="Cons, one per line" value={toolForm.cons} onChange={(cons) => setToolForm({ ...toolForm, cons })} />
          <TextArea label="Alternatives, one per line" value={toolForm.alternatives} onChange={(alternatives) => setToolForm({ ...toolForm, alternatives })} />
          <TextArea label="Use cases, one per line" value={toolForm.use_cases} onChange={(use_cases) => setToolForm({ ...toolForm, use_cases })} />
          <TextArea label="FAQs: question | answer" value={toolForm.faqs} onChange={(faqs) => setToolForm({ ...toolForm, faqs })} />
          <Field label="SEO title" value={toolForm.seo_title} onChange={(seo_title) => setToolForm({ ...toolForm, seo_title })} />
          <TextArea label="SEO description" value={toolForm.seo_description} onChange={(seo_description) => setToolForm({ ...toolForm, seo_description })} />
          <button onClick={saveTool} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Save AI Tool</button>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Prompt Library</h2>
          <Field label="Prompt title" value={promptForm.title} onChange={(title) => setPromptForm({ ...promptForm, title })} />
          <Field label="Category" value={promptForm.category} onChange={(category) => setPromptForm({ ...promptForm, category })} />
          <Field label="Audience" value={promptForm.audience} onChange={(audience) => setPromptForm({ ...promptForm, audience })} />
          <Field label="Language" value={promptForm.language} onChange={(language) => setPromptForm({ ...promptForm, language })} />
          <TextArea label="Use case" value={promptForm.use_case} onChange={(use_case) => setPromptForm({ ...promptForm, use_case })} />
          <TextArea label="Prompt" value={promptForm.prompt} onChange={(prompt) => setPromptForm({ ...promptForm, prompt })} rows={8} />
          <TextArea label="Tags, one per line" value={promptForm.tags} onChange={(tags) => setPromptForm({ ...promptForm, tags })} />
          <button onClick={savePrompt} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Save Prompt</button>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Daily AI Brief</h2>
          <Field label="Brief title" value={briefForm.title} onChange={(title) => setBriefForm({ ...briefForm, title })} />
          <TextArea label="Summary" value={briefForm.summary} onChange={(summary) => setBriefForm({ ...briefForm, summary })} />
          <TextArea label="Key updates, one per line" value={briefForm.key_updates} onChange={(key_updates) => setBriefForm({ ...briefForm, key_updates })} />
          <Field label="Tool of day name" value={briefForm.tool_name} onChange={(tool_name) => setBriefForm({ ...briefForm, tool_name })} />
          <Field label="Tool URL" value={briefForm.tool_url} onChange={(tool_url) => setBriefForm({ ...briefForm, tool_url })} />
          <TextArea label="Why this tool today" value={briefForm.tool_reason} onChange={(tool_reason) => setBriefForm({ ...briefForm, tool_reason })} />
          <TextArea label="Prompts, one per line" value={briefForm.prompts} onChange={(prompts) => setBriefForm({ ...briefForm, prompts })} />
          <TextArea label="Impact India" value={briefForm.impact_india} onChange={(impact_india) => setBriefForm({ ...briefForm, impact_india })} />
          <button onClick={saveBrief} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Publish Brief</button>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Comparison Pages</h2>
          <Field label="Title" value={comparisonForm.title} onChange={(title) => setComparisonForm({ ...comparisonForm, title })} />
          <Field label="Category" value={comparisonForm.category} onChange={(category) => setComparisonForm({ ...comparisonForm, category })} />
          <Field label="Tool A" value={comparisonForm.tool_a} onChange={(tool_a) => setComparisonForm({ ...comparisonForm, tool_a })} />
          <Field label="Tool B" value={comparisonForm.tool_b} onChange={(tool_b) => setComparisonForm({ ...comparisonForm, tool_b })} />
          <Field label="Winner" value={comparisonForm.winner} onChange={(winner) => setComparisonForm({ ...comparisonForm, winner })} />
          <TextArea label="Summary" value={comparisonForm.summary} onChange={(summary) => setComparisonForm({ ...comparisonForm, summary })} />
          <TextArea label="Best for, one per line" value={comparisonForm.best_for} onChange={(best_for) => setComparisonForm({ ...comparisonForm, best_for })} />
          <TextArea label="Scorecard rows: label | tool A value | tool B value" value={comparisonForm.scorecard} onChange={(scorecard) => setComparisonForm({ ...comparisonForm, scorecard })} />
          <TextArea label="Pros/cons bullets, one per line" value={comparisonForm.pros_cons} onChange={(pros_cons) => setComparisonForm({ ...comparisonForm, pros_cons })} />
          <TextArea label="FAQs: question | answer" value={comparisonForm.faqs} onChange={(faqs) => setComparisonForm({ ...comparisonForm, faqs })} />
          <button onClick={saveComparison} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Publish Comparison</button>
        </div>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-4">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Saved Tools</h2>
          <div className="mt-4 space-y-2 text-sm text-zinc-300">
            {tools.length ? tools.slice(0, 10).map((item) => (
              <div key={item.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
                <div>{item.name} - {item.category}</div>
                <button
                  type="button"
                  onClick={() => generateGrowthReel(`/admin/growth/ai-tools/${item.id}/reels`, `tool-${item.id}`)}
                  disabled={reelLoading === `tool-${item.id}`}
                  className="mt-3 rounded-xl bg-orange-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {reelLoading === `tool-${item.id}` ? "Queueing..." : "Generate reel"}
                </button>
              </div>
            )) : <p className="text-zinc-500">No items yet.</p>}
          </div>
        </div>
        <List title="Saved Prompts" items={prompts.map((item) => `${item.title} - ${item.category}`)} />
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Saved Briefs</h2>
          <div className="mt-4 space-y-2 text-sm text-zinc-300">
            {briefs.length ? briefs.slice(0, 10).map((item) => (
              <div key={item.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
                <div>{item.title} - {item.status}</div>
                <button
                  type="button"
                  onClick={() => generateGrowthReel(`/admin/growth/daily-briefs/${item.id}/reels`, `brief-${item.id}`)}
                  disabled={reelLoading === `brief-${item.id}`}
                  className="mt-3 rounded-xl bg-orange-500 px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {reelLoading === `brief-${item.id}` ? "Queueing..." : "Generate reel"}
                </button>
              </div>
            )) : <p className="text-zinc-500">No items yet.</p>}
          </div>
        </div>
        <List title="Saved Comparisons" items={comparisons.map((item) => `${item.title} - ${item.status}`)} />
      </section>

      {reelStatus && (
        <section className="mt-8 rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Latest Reel Job</h2>
          <div className="mt-4 grid gap-2 text-sm text-zinc-300 md:grid-cols-2">
            <p><strong>Status:</strong> {reelStatus.status}</p>
            <p><strong>Job:</strong> {reelStatus.job_id}</p>
            <p><strong>Source:</strong> {reelStatus.source_type} #{reelStatus.source_id}</p>
            <p><strong>Platform:</strong> {reelStatus.platform}</p>
            {reelStatus.output_type && <p><strong>Output type:</strong> {reelStatus.output_type}</p>}
            {reelStatus.script_path && <a href={storageUrl(reelStatus.script_path)} target="_blank" rel="noreferrer" className="text-orange-300 underline">Open script</a>}
            {reelStatus.subtitle_path && <a href={storageUrl(reelStatus.subtitle_path)} target="_blank" rel="noreferrer" className="text-orange-300 underline">Open subtitles</a>}
            {reelStatus.output && <a href={storageUrl(reelStatus.output)} target="_blank" rel="noreferrer" className="text-orange-300 underline">Open output</a>}
            {reelStatus.error && <p className="text-red-300">Error: {reelStatus.error}</p>}
          </div>
        </section>
      )}
    </main>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="mt-4 block text-sm text-zinc-400">
      {label}
      <input className="mt-2 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-white" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function TextArea({ label, value, onChange, rows = 4 }: { label: string; value: string; onChange: (value: string) => void; rows?: number }) {
  return (
    <label className="mt-4 block text-sm text-zinc-400">
      {label}
      <textarea className="mt-2 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-white" rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <div className="mt-4 space-y-2 text-sm text-zinc-300">
        {items.length ? items.slice(0, 10).map((item) => <div key={item} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">{item}</div>) : <p className="text-zinc-500">No items yet.</p>}
      </div>
    </div>
  );
}
