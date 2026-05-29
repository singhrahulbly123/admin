"use client";

import { ChangeEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken } from "@/lib/api";

type BlockType = "heading" | "paragraph" | "image" | "quote";

type Block = {
  id: string;
  type: BlockType;
  content: string;
};

type Revision = {
  id: number;
  user: { name: string };
  revision_note?: string;
  created_at: string;
};

type HeadlineVariant = {
  id: number;
  headline: string;
  score?: number;
  reason?: string;
  impressions_count?: number;
  clicks_count?: number;
  ctr?: number;
};

type HeadlineExperiment = {
  id: number;
  title?: string;
  description?: string;
  status?: string;
  winner_variant_id?: number;
  variants?: HeadlineVariant[];
};

type ArticleApiData = {
  id?: number;
  title?: string;
  slug?: string;
  excerpt?: string;
  featured_image?: string;
  category?: { id?: string; slug?: string };
  locale?: string;
  content_type?: string;
  status?: string;
  scheduled_at?: string;
  seo?: { meta_title?: string; meta_description?: string; keywords?: string[] };
  body?: string;
};

type ArticlePayload = {
  title: string;
  slug: string;
  excerpt: string;
  featured_image: string;
  category_id: string;
  locale: string;
  content_type: string;
  status: string;
  seo_meta_title: string;
  seo_meta_description: string;
  seo_keywords: string;
  revision_note: string;
  body: string;
};

const defaultArticle: ArticlePayload = {
  title: "",
  slug: "",
  excerpt: "",
  featured_image: "",
  category_id: "",
  locale: "en",
  content_type: "article",
  status: "draft",
  seo_meta_title: "",
  seo_meta_description: "",
  seo_keywords: "",
  revision_note: "",
  body: "",
};

type ReelStatus = {
  status: string;
  output?: string;
  audio_path?: string;
  subtitle_path?: string;
  platform?: string;
  job_id?: string;
  error?: string;
  updated_at?: string;
};

const statusOptions = ["draft", "review", "scheduled", "published", "archived"];

const newBlock = (type: BlockType, content = ""): Block => {
  const cryptoWithUuid = globalThis.crypto as Crypto & { randomUUID?: () => string };
  const id = typeof cryptoWithUuid.randomUUID === 'function' ? cryptoWithUuid.randomUUID() : String(Math.random()).slice(2);

  return {
    id,
    type,
    content,
  };
};

const parseBlocks = (body: string): Block[] => {
  if (!body) {
    return [newBlock("paragraph", "")];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(body, "text/html");
  const blocks: Block[] = [];

  doc.body.childNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }

    const element = node as HTMLElement;
    switch (element.tagName.toLowerCase()) {
      case "h1":
      case "h2":
      case "h3":
        blocks.push(newBlock("heading", element.textContent ?? ""));
        break;
      case "blockquote":
        blocks.push(newBlock("quote", element.textContent ?? ""));
        break;
      case "img":
        blocks.push(newBlock("image", element.getAttribute("src") ?? ""));
        break;
      case "ul": {
        const items = Array.from(element.querySelectorAll("li")).map((li) => li.textContent?.trim() ?? "");
        blocks.push(newBlock("paragraph", items.filter(Boolean).join("\n")));
        break;
      }
      default:
        blocks.push(newBlock("paragraph", element.textContent ?? ""));
    }
  });

  if (blocks.length === 0) {
    return [newBlock("paragraph", body)];
  }

  return blocks;
};

const blocksToHtml = (blocks: Block[]) => {
  return blocks
    .map((block) => {
      switch (block.type) {
        case "heading":
          return `<h2>${block.content}</h2>`;
        case "quote":
          return `<blockquote>${block.content}</blockquote>`;
        case "image":
          return `<img src="${block.content}" alt="" />`;
        default:
          return `<p>${block.content.replace(/\n/g, "<br />")}</p>`;
      }
    })
    .join("\n");
};

const markdownToHtml = (markdown: string) => {
  return markdown
    .split(/\n{2,}/)
    .map((block) => {
      const trimmed = block.trim();
      if (/^#{1,6}\s/.test(trimmed)) {
        return `<h2>${trimmed.replace(/^#{1,6}\s/, "").trim()}</h2>`;
      }
      if (/^>\s/.test(trimmed)) {
        return `<blockquote>${trimmed.replace(/^>\s/, "").trim()}</blockquote>`;
      }
      const imageMatch = trimmed.match(/^!\[[^\]]*\]\(([^)]+)\)/);
      if (imageMatch) {
        return `<img src="${imageMatch[1]}" alt="" />`;
      }
      return `<p>${trimmed.replace(/\n/g, "<br />")}</p>`;
    })
    .join("\n");
};

const htmlToMarkdown = (html: string) => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const lines: string[] = [];
  doc.body.childNodes.forEach((node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    if (element.tagName === "H1" || element.tagName === "H2" || element.tagName === "H3") {
      lines.push(`## ${element.textContent?.trim() ?? ""}`);
      return;
    }
    if (element.tagName === "BLOCKQUOTE") {
      lines.push(`> ${element.textContent?.trim() ?? ""}`);
      return;
    }
    if (element.tagName === "IMG") {
      lines.push(`![image](${element.getAttribute("src") ?? ""})`);
      return;
    }
    lines.push(element.textContent?.trim() ?? "");
  });
  return lines.join("\n\n");
};

export default function ArticleEditor({ articleId }: { articleId?: string | null }) {
  const router = useRouter();
  const [article, setArticle] = useState<ArticlePayload>(defaultArticle);
  const [blocks, setBlocks] = useState<Block[]>([newBlock("paragraph", "")]);
  const [revisions, setRevisions] = useState<Revision[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [editingMarkdown, setEditingMarkdown] = useState(false);
  const [markdownText, setMarkdownText] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [rewriteLoading, setRewriteLoading] = useState(false);
  const [translateLoading, setTranslateLoading] = useState(false);
  const [translationLocale, setTranslationLocale] = useState("en");
  const [reelPlatform, setReelPlatform] = useState("instagram_reel");
  const [reelVoice, setReelVoice] = useState("alloy");
  const [includeSubtitles, setIncludeSubtitles] = useState(true);
  const [reelJobId, setReelJobId] = useState<string | null>(null);
  const [reelStatus, setReelStatus] = useState<ReelStatus | null>(null);
  const [reelLoading, setReelLoading] = useState(false);
  const [headlineCandidates, setHeadlineCandidates] = useState<string>("");
  const [headlineVariants, setHeadlineVariants] = useState<HeadlineVariant[]>([]);
  const [experiment, setExperiment] = useState<HeadlineExperiment | null>(null);
  const [headlineLoading, setHeadlineLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadRevisions = useCallback(async () => {
    if (!articleId) return;
    const token = getToken();
    if (!token) return;
    const res = await api<{ data: Revision[] }>(`/admin/articles/${articleId}/revisions`, {}, token);
    setRevisions(res.data ?? []);
  }, [articleId]);

  const loadHeadlineExperiment = useCallback(async () => {
    if (!articleId) return;
    const token = getToken();
    if (!token) return;

    try {
      const res = await api<{ data: HeadlineExperiment[] }>(`/admin/articles/${articleId}/headline-experiments`, {}, token);
      const experiments = res.data ?? [];
      setExperiment(experiments[0] ?? null);
      setHeadlineVariants(experiments[0]?.variants ?? []);
    } catch {
      setExperiment(null);
      setHeadlineVariants([]);
    }
  }, [articleId]);

  useEffect(() => {
    const token = getToken();
    if (!token || !articleId) return;

    api<{ data: ArticleApiData }>(`/admin/articles/${articleId}?full=1`, {}, token).then((res) => {
      const data = res.data;
      setArticle({
        title: data.title ?? "",
        slug: data.slug ?? "",
        excerpt: data.excerpt ?? "",
        featured_image: data.featured_image ?? "",
        category_id: data.category?.id ?? "",
        locale: data.locale ?? "en",
        content_type: data.content_type ?? "article",
        status: data.status ?? "draft",
        seo_meta_title: data.seo?.meta_title ?? "",
        seo_meta_description: data.seo?.meta_description ?? "",
        seo_keywords: Array.isArray(data.seo?.keywords) ? data.seo.keywords.join(", ") : "",
        revision_note: "",
        body: data.body ?? "",
      });
      setScheduledAt(data.scheduled_at ? new Date(data.scheduled_at).toISOString().slice(0, 16) : "");
      setBlocks(parseBlocks(data.body ?? ""));
    });

    loadRevisions();
    loadHeadlineExperiment();
  }, [articleId, loadRevisions, loadHeadlineExperiment]);
  const addBlock = (type: BlockType) => {
    setBlocks((current) => [...current, newBlock(type, "")]);
  };

  const updateBlock = (id: string, content: string) => {
    setBlocks((current) => current.map((block) => (block.id === id ? { ...block, content } : block)));
  };

  const removeBlock = (id: string) => {
    setBlocks((current) => {
      const next = current.filter((block) => block.id !== id);
      return next.length > 0 ? next : [newBlock("paragraph", "")];
    });
  };

  const moveBlock = (draggedBlockId: string, targetBlockId: string) => {
    if (draggedBlockId === targetBlockId) return;

    setBlocks((current) => {
      const draggedIndex = current.findIndex((block) => block.id === draggedBlockId);
      const targetIndex = current.findIndex((block) => block.id === targetBlockId);
      if (draggedIndex < 0 || targetIndex < 0) return current;

      const next = [...current];
      const [draggedBlock] = next.splice(draggedIndex, 1);
      next.splice(targetIndex, 0, draggedBlock);
      return next;
    });
    setDraggedId(null);
  };

  const saveArticle = async () => {
    setIsSaving(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setMessage("Please login first.");
      setIsSaving(false);
      return;
    }

    const payload = {
      title: article.title,
      slug: article.slug,
      excerpt: article.excerpt,
      featured_image: article.featured_image,
      category_id: article.category_id,
      locale: article.locale,
      content_type: article.content_type,
      status: article.status,
      scheduled_at: scheduledAt || null,
      body: editingMarkdown ? markdownToHtml(markdownText) : blocksToHtml(blocks),
      seo: {
        meta_title: article.seo_meta_title,
        meta_description: article.seo_meta_description,
        keywords: article.seo_keywords.split(",").map((keyword) => keyword.trim()).filter(Boolean),
      },
      revision_note: article.revision_note,
    };

    try {
      const response = articleId
        ? await api<{ data: { id: number } }>(`/admin/articles/${articleId}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
          }, token)
        : await api<{ data: { id: number } }>(`/admin/articles`, {
            method: "POST",
            body: JSON.stringify(payload),
          }, token);

      const saved = response.data;
      setMessage("Article saved.");
      if (!articleId) {
        router.push(`/articles/${saved.id}`);
      } else {
        setArticle((current) => ({ ...current, revision_note: "" }));
        loadRevisions();
      }
    } catch {
      setMessage("Failed to save article.");
    }

    setIsSaving(false);
  };

  // Autosave: debounce user changes and call backend autosave endpoint
  const autosaveTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!articleId) return;
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);

    autosaveTimer.current = window.setTimeout(async () => {
      const token = getToken();
      if (!token) return;

      try {
        await api(`/admin/articles/${articleId}/autosave`, {
          method: "POST",
          body: JSON.stringify({
            title: article.title,
            excerpt: article.excerpt,
            body: editingMarkdown ? markdownToHtml(markdownText) : blocksToHtml(blocks),
            seo: {
              meta_title: article.seo_meta_title,
              meta_description: article.seo_meta_description,
              keywords: article.seo_keywords.split(",").map((k) => k.trim()).filter(Boolean),
            },
          }),
        }, token);
      } catch {
        // ignore autosave errors silently
      }
    }, 5000);

    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, [articleId, article.title, article.excerpt, article.seo_meta_title, article.seo_meta_description, article.seo_keywords, blocks, editingMarkdown, markdownText]);

  const toggleMarkdownMode = () => {
    if (editingMarkdown) {
      setBlocks(parseBlocks(markdownToHtml(markdownText)));
    } else {
      setMarkdownText(htmlToMarkdown(blocksToHtml(blocks)));
    }
    setEditingMarkdown((current) => !current);
  };

  const uploadMedia = async (file: File) => {
    const token = getToken();
    if (!token) return;
    const form = new FormData();
    form.append("file", file);
    setMessage(null);
    try {
      const response = await api<{ url: string }>(`/admin/media/upload`, {
        method: "POST",
        body: form,
      }, token);
      const url = response.url;
      setArticle((current) => ({ ...current, featured_image: url }));
      setBlocks((current) => [...current, newBlock("image", url)]);
      setMessage("Media uploaded and inserted into the story.");
    } catch {
      setMessage("Media upload failed.");
    }
  };

  const handleMediaInput = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await uploadMedia(file);
    event.target.value = "";
  };

  const rewriteArticle = async () => {
    if (!articleId) return;
    setRewriteLoading(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setRewriteLoading(false);
      return;
    }

    try {
      const response = await api<{ rewrite: Record<string, unknown> }>(`/admin/ai/rewrite`, {
        method: "POST",
        body: JSON.stringify({ article_id: articleId }),
      }, token);
      const rewrite = response.rewrite as Record<string, string | undefined>;
      if (rewrite.body) {
        setArticle((current) => ({
          ...current,
          title: rewrite.title ?? current.title,
          excerpt: rewrite.excerpt ?? current.excerpt,
          seo_meta_title: current.seo_meta_title,
          seo_meta_description: current.seo_meta_description,
          revision_note: current.revision_note,
          body: rewrite.body ?? current.body,
        }));
        setBlocks(parseBlocks(String(rewrite.body)));
        setMessage("Article rewritten with AI guidance.");
      }
    } catch {
      setMessage("AI rewrite failed.");
    }
    setRewriteLoading(false);
  };

  const translateArticle = async () => {
    if (!articleId) return;
    setTranslateLoading(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setTranslateLoading(false);
      return;
    }

    try {
      const response = await api<{ translation: Record<string, unknown> }>(`/admin/ai/translate`, {
        method: "POST",
        body: JSON.stringify({ article_id: articleId, target_locale: translationLocale }),
      }, token);
      const translation = response.translation as Record<string, string | undefined>;
      if (translation.body) {
        setArticle((current) => ({
          ...current,
          title: translation.title ?? current.title,
          excerpt: translation.excerpt ?? current.excerpt,
          locale: translationLocale,
          body: translation.body ?? current.body,
        }));
        setBlocks(parseBlocks(String(translation.body)));
        setMessage(`Article translated to ${translationLocale}.`);
      }
    } catch {
      setMessage("AI translation failed.");
    }
    setTranslateLoading(false);
  };

  const scoreHeadlines = async () => {
    if (!articleId || !headlineCandidates.trim()) return;
    setHeadlineLoading(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setHeadlineLoading(false);
      setMessage("Please login first.");
      return;
    }

    const headlines = headlineCandidates.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (headlines.length < 2) {
      setMessage("Please provide at least two headlines to score.");
      setHeadlineLoading(false);
      return;
    }

    try {
      const response = await api<{ scores: HeadlineVariant[] }>(`/admin/ai/articles/${articleId}/headline-score`, {
        method: "POST",
        body: JSON.stringify({ headlines, locale: article.locale }),
      }, token);
      setHeadlineVariants(response.scores ?? []);
      setMessage("Headline scoring complete.");
    } catch {
      setMessage("Headline scoring failed.");
    }
    setHeadlineLoading(false);
  };

  const startHeadlineExperiment = async () => {
    if (!articleId || !headlineCandidates.trim()) return;
    setHeadlineLoading(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setHeadlineLoading(false);
      setMessage("Please login first.");
      return;
    }

    const headlines = headlineCandidates.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (headlines.length < 2) {
      setMessage("Please provide at least two headlines to run an experiment.");
      setHeadlineLoading(false);
      return;
    }

    try {
      const response = await api<{ data: HeadlineExperiment }>(`/admin/articles/${articleId}/headline-experiments`, {
        method: "POST",
        body: JSON.stringify({ headlines, title: `Discover headline experiment for ${article.title}` }),
      }, token);
      setExperiment(response.data);
      setHeadlineVariants(response.data.variants ?? []);
      setMessage("Headline experiment created.");
    } catch {
      setMessage("Failed to create headline experiment.");
    }
    setHeadlineLoading(false);
  };

  const refreshHeadlineExperiment = async () => {
    await loadHeadlineExperiment();
  };

  const publishArticle = async () => {
    if (!articleId) return;
    setIsSaving(true);
    const token = getToken();
    if (!token) return;
    try {
      await api(`/admin/articles/${articleId}/publish`, { method: "POST" }, token);
      setArticle((current) => ({ ...current, status: "published" }));
      setMessage("Article published.");
    } catch {
      setMessage("Publish failed.");
    }
    setIsSaving(false);
  };

  const storageUrl = (path: string) => {
    if (!path) return path;
    return path.replace(/^public\//, "/storage/");
  };

  const isValidImageUrl = (value: string) => {
    if (!value) return false;
    const trimmed = value.trim();
    try {
      const url = trimmed.startsWith("/") ? new URL(trimmed, window.location.origin) : new URL(trimmed);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  };

  const pollReelStatus = async (jobId: string, attempt = 0) => {
    if (!articleId) return;
    const token = getToken();
    if (!token) return;

    try {
      const response = await api<{ data: ReelStatus }>(`/admin/articles/${articleId}/reels/${jobId}`, {}, token);
      const status = response.data;
      setReelStatus(status);

      if (status?.status === 'queued' || status?.status === 'processing') {
        setTimeout(() => pollReelStatus(jobId, attempt + 1), 2500);
      }
    } catch (error) {
      if (attempt < 8) {
        setReelStatus({ status: 'queued', job_id: jobId });
        setTimeout(() => pollReelStatus(jobId, attempt + 1), 2500);
        return;
      }

      setReelStatus({
        status: 'failed',
        job_id: jobId,
        error: error instanceof Error ? error.message : 'Unable to load reel status.',
      });
    }
  };

  const generateReel = async () => {
    if (!articleId) return;
    setReelLoading(true);
    setMessage(null);
    const token = getToken();
    if (!token) {
      setMessage('Please login first.');
      setReelLoading(false);
      return;
    }

    try {
      const response = await api<{ data: { job_id: string } }>(`/admin/articles/${articleId}/reels`, {
        method: 'POST',
        body: JSON.stringify({
          platform: reelPlatform,
          voice: reelVoice,
          include_subtitles: includeSubtitles,
        }),
      }, token);

      const jobId = response.data.job_id;
      setReelJobId(jobId);
      setReelStatus({ status: 'queued', job_id: jobId });
      pollReelStatus(jobId);
      setMessage('Reel generation queued.');
    } catch {
      setMessage('Failed to queue reel generation.');
    }

    setReelLoading(false);
  };

  const restoreRevision = async (revisionId: number) => {
    if (!articleId) return;
    const token = getToken();
    if (!token) return;
    try {
      const response = await api<{ data: ArticleApiData }>(`/admin/articles/${articleId}/revisions/${revisionId}/restore`, {
        method: "POST",
      }, token);
      const restored = response.data;
      setArticle({
        title: restored.title ?? article.title,
        slug: restored.slug ?? article.slug,
        excerpt: restored.excerpt ?? article.excerpt,
        featured_image: restored.featured_image ?? article.featured_image,
        category_id: restored.category?.id ?? article.category_id,
        locale: restored.locale ?? article.locale,
        content_type: restored.content_type ?? article.content_type,
        status: restored.status ?? article.status,
        seo_meta_title: restored.seo?.meta_title ?? article.seo_meta_title,
        seo_meta_description: restored.seo?.meta_description ?? article.seo_meta_description,
        seo_keywords: Array.isArray(restored.seo?.keywords) ? restored.seo.keywords.join(", ") : article.seo_keywords,
        revision_note: "",
        body: restored.body ?? article.body,
      });
      setBlocks(parseBlocks(restored.body ?? article.body));
      setMessage("Revision restored.");
      loadRevisions();
    } catch {
      setMessage("Failed to restore revision.");
    }
  };

  return (
    <div className="min-h-screen p-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{articleId ? "Edit Article" : "New Article"}</h1>
          <p className="mt-1 text-sm text-zinc-500">Write stories with a drag-and-drop block editor and save workflow revisions.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={saveArticle}
            disabled={isSaving}
            className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
          >
            Save Draft
          </button>
          {articleId && (
            <button
              type="button"
              onClick={publishArticle}
              disabled={isSaving}
              className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
            >
              Publish
            </button>
          )}
          {articleId && (
            <button
              type="button"
              onClick={async () => {
                if (!confirm("Are you sure you want to delete this article?")) return;
                const token = getToken();
                if (!token) return;
                try {
                  await api(`/admin/articles/${articleId}`, { method: 'DELETE' }, token);
                  router.push("/articles");
                } catch {
                  setMessage("Failed to delete article.");
                }
              }}
              disabled={isSaving}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {message && <div className="mt-4 rounded-xl border border-orange-500 bg-orange-950/30 p-4 text-orange-200">{message}</div>}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr] lg:items-start mt-8">
        <div className="space-y-6">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">Article details</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[
                { label: "Title", value: article.title, name: "title" },
                { label: "Slug", value: article.slug, name: "slug" },
                { label: "Excerpt", value: article.excerpt, name: "excerpt", as: "textarea" },
                { label: "Featured Image URL", value: article.featured_image, name: "featured_image" },
                { label: "Category Slug", value: article.category_id, name: "category_id" },
                { label: "Locale", value: article.locale, name: "locale" },
              ].map((field) => (
                <label key={field.name} className="block text-sm text-zinc-300">
                  <span className="text-zinc-400">{field.label}</span>
                  {field.as === "textarea" ? (
                    <textarea
                      value={field.value}
                      onChange={(event) => setArticle((current) => ({ ...current, [field.name]: event.target.value }))}
                      className="mt-2 h-24 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                    />
                  ) : (
                    <input
                      value={field.value}
                      onChange={(event) => setArticle((current) => ({ ...current, [field.name]: event.target.value }))}
                      className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                    />
                  )}
                </label>
              ))}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Status</span>
                <select
                  value={article.status}
                  onChange={(event) => setArticle((current) => ({ ...current, status: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Revision note</span>
                <input
                  value={article.revision_note}
                  onChange={(event) => setArticle((current) => ({ ...current, revision_note: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Schedule publish</span>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={toggleMarkdownMode}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-800"
                >
                  {editingMarkdown ? "Switch to block editor" : "Switch to markdown"}
                </button>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-800"
                  >
                    Upload media
                  </button>
                  {articleId && (
                    <button
                      type="button"
                      onClick={rewriteArticle}
                      disabled={rewriteLoading}
                      className="rounded-xl border border-orange-500 bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
                    >
                      AI Rewrite
                    </button>
                  )}
                  {articleId && (
                    <button
                      type="button"
                      onClick={translateArticle}
                      disabled={translateLoading}
                      className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
                    >
                      Translate
                    </button>
                  )}
                </div>
                <select
                  value={translationLocale}
                  onChange={(event) => setTranslationLocale(event.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                >
                  <option value="en">English</option>
                  <option value="hi">Hindi</option>
                  <option value="bn">Bengali</option>
                  <option value="ta">Tamil</option>
                </select>
                <input ref={fileInputRef} type="file" accept="image/*,video/*" hidden onChange={handleMediaInput} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">SEO Settings</h2>
            <div className="mt-5 space-y-4">
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Meta Title</span>
                <input
                  value={article.seo_meta_title}
                  onChange={(event) => setArticle((current) => ({ ...current, seo_meta_title: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Meta Description</span>
                <textarea
                  value={article.seo_meta_description}
                  onChange={(event) => setArticle((current) => ({ ...current, seo_meta_description: event.target.value }))}
                  className="mt-2 h-24 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
              <label className="block text-sm text-zinc-300">
                <span className="text-zinc-400">Keywords</span>
                <input
                  value={article.seo_keywords}
                  onChange={(event) => setArticle((current) => ({ ...current, seo_keywords: event.target.value }))}
                  placeholder="comma separated"
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">Discover headline testing</h2>
            <p className="mt-1 text-sm text-zinc-500">Use AI scoring and headline A/B testing to improve CTR for Google Discover.</p>
            <label className="mt-4 block text-sm text-zinc-300">
              <span className="text-zinc-400">Candidate headlines (one per line)</span>
              <textarea
                value={headlineCandidates}
                onChange={(event) => setHeadlineCandidates(event.target.value)}
                className="mt-2 h-40 w-full rounded-2xl border border-zinc-800 bg-zinc-950 px-3 py-3 text-sm text-zinc-100"
                placeholder="Write multiple headline options to score and test."
              />
            </label>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={scoreHeadlines}
                disabled={headlineLoading}
                className="rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
              >
                {headlineLoading ? 'Scoring…' : 'Score headlines'}
              </button>
              <button
                type="button"
                onClick={startHeadlineExperiment}
                disabled={headlineLoading}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-800 disabled:opacity-50"
              >
                Start experiment
              </button>
              <button
                type="button"
                onClick={refreshHeadlineExperiment}
                className="rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm text-zinc-100 hover:bg-zinc-800"
              >
                Refresh experiment
              </button>
            </div>

            {(headlineVariants.length > 0 || experiment) && (
              <div className="mt-6 space-y-4">
                {experiment && (
                  <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-200">
                    <p><strong>Current experiment:</strong> {experiment.title}</p>
                    <p className="mt-1 text-zinc-400">Status: {experiment.status}</p>
                  </div>
                )}
                <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
                  <table className="min-w-full text-left text-sm text-zinc-100">
                    <thead className="border-b border-zinc-800 bg-zinc-900 text-zinc-400">
                      <tr>
                        <th className="px-4 py-3">Headline</th>
                        <th className="px-4 py-3">Score</th>
                        <th className="px-4 py-3">CTR %</th>
                        <th className="px-4 py-3">Impressions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {headlineVariants.map((variant) => (
                        <tr key={variant.id} className="border-b border-zinc-800">
                          <td className="px-4 py-3 text-zinc-200">{variant.headline}</td>
                          <td className="px-4 py-3">{variant.score ?? '-'}</td>
                          <td className="px-4 py-3">{variant.ctr?.toFixed?.(2) ?? '-'}</td>
                          <td className="px-4 py-3">{variant.impressions_count ?? 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">Story blocks</h2>
            <p className="mt-1 text-sm text-zinc-500">Drag and drop blocks to reorder content.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(["heading", "paragraph", "quote", "image"] as BlockType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => addBlock(type)}
                  className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-1 text-sm text-zinc-100 hover:bg-zinc-800"
                >
                  + {type}
                </button>
              ))}
            </div>

            {editingMarkdown ? (
              <textarea
                value={markdownText}
                onChange={(event) => setMarkdownText(event.target.value)}
                rows={18}
                className="mt-5 w-full rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3 text-sm text-zinc-100"
                placeholder="Write or paste markdown content here..."
              />
            ) : (
              <div className="mt-5 space-y-4">
                {blocks.map((block) => (
                  <div
                    key={block.id}
                    draggable
                    onDragStart={() => setDraggedId(block.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => draggedId && moveBlock(draggedId, block.id)}
                    className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-sm uppercase tracking-wide text-zinc-400">{block.type}</div>
                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        className="text-sm text-red-400 hover:text-red-300"
                      >
                        Remove
                      </button>
                    </div>
                    {block.type === "image" ? (
                      <input
                        value={block.content}
                        onChange={(event) => updateBlock(block.id, event.target.value)}
                        placeholder="Image URL"
                        className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
                      />
                    ) : (
                      <textarea
                        value={block.content}
                        onChange={(event) => updateBlock(block.id, event.target.value)}
                        rows={block.type === "paragraph" ? 4 : 2}
                        className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-sm text-zinc-100"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <h2 className="text-xl font-semibold">Preview</h2>
            <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-sm text-zinc-300">
              <div className="text-lg font-semibold text-white">{article.title || "Untitled story"}</div>
              <p className="mt-2 text-zinc-400">{article.excerpt || "A quick editorial summary appears here."}</p>
              <div className="mt-4 space-y-3">
                {blocks.map((block) => (
                  <div key={block.id}>
                    {block.type === "heading" && <h3 className="text-base font-semibold text-white">{block.content}</h3>}
                    {block.type === "quote" && <blockquote className="rounded-xl border-l-4 border-orange-500 bg-zinc-950 p-3 text-sm italic text-zinc-300">{block.content}</blockquote>}
                    {block.type === "image" && block.content && (
                      <div className="rounded-xl border border-zinc-800 overflow-hidden">
                        <div className="relative h-56 overflow-hidden rounded-2xl bg-zinc-950">
                          {isValidImageUrl(block.content) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={block.content}
                              alt="block image"
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-sm text-zinc-500">
                              Enter a valid image URL to preview.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {block.type === "paragraph" && <p className="text-sm leading-6 text-zinc-300">{block.content}</p>}
                  </div>
                ))}
              </div>
            </div>
          </section>

          {articleId && (
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-semibold">Reel generation</h2>
              <p className="mt-1 text-sm text-zinc-500">Create a short-form video reel with English/Global voiceover, subtitles, and platform presets.</p>
              <div className="mt-4 space-y-4">
                <label className="block text-sm text-zinc-300">
                  <span className="text-zinc-400">Platform</span>
                  <select
                    value={reelPlatform}
                    onChange={(event) => setReelPlatform(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                  >
                    <option value="instagram_reel">Instagram Reel</option>
                    <option value="youtube_short">YouTube Short</option>
                    <option value="facebook_reel">Facebook Reel</option>
                    <option value="web_story">Web Story Video</option>
                  </select>
                </label>
                <label className="block text-sm text-zinc-300">
                  <span className="text-zinc-400">Voice</span>
                  <select
                    value={reelVoice}
                    onChange={(event) => setReelVoice(event.target.value)}
                    className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                  >
                    <option value="alloy">Global English Voice (Alloy)</option>
                    <option value="nova">Global English Voice (Nova)</option>
                    <option value="hi-IN-Standard-A">Hindi Voice A</option>
                    <option value="hi-IN-Standard-B">Hindi Voice B</option>
                  </select>
                </label>
                <label className="flex items-center gap-3 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    checked={includeSubtitles}
                    onChange={(event) => setIncludeSubtitles(event.target.checked)}
                    className="h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-orange-500"
                  />
                  <span>Include subtitles</span>
                </label>
                <button
                  type="button"
                  onClick={generateReel}
                  disabled={reelLoading}
                  className="w-full rounded-xl bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400 disabled:opacity-50"
                >
                  {reelLoading ? 'Generating reel...' : 'Generate Reel'}
                </button>
                {reelStatus && (
                  <div className="rounded-2xl border border-zinc-700 bg-zinc-950 p-4 text-sm text-zinc-200">
                    <p><strong>Status:</strong> {reelStatus.status}</p>
                    {reelJobId && <p className="text-zinc-400">Job ID: {reelJobId}</p>}
                    {(reelStatus.status === 'queued' || reelStatus.status === 'processing') && (
                      <p className="mt-2 text-zinc-400">Reel generation is running. This panel updates automatically.</p>
                    )}
                    {reelStatus.updated_at && (
                      <p className="mt-2 text-zinc-500">Last update: {reelStatus.updated_at}</p>
                    )}
                    {reelStatus.output && (
                      <p className="mt-2">
                        <a href={storageUrl(reelStatus.output)} target="_blank" rel="noreferrer" className="text-orange-300 underline">
                          View generated video
                        </a>
                      </p>
                    )}
                    {reelStatus.audio_path && (
                      <p className="mt-2 text-zinc-400">Audio produced at {storageUrl(reelStatus.audio_path)}</p>
                    )}
                    {reelStatus.subtitle_path && (
                      <p className="mt-2 text-zinc-400">Subtitles produced at {storageUrl(reelStatus.subtitle_path)}</p>
                    )}
                    {reelStatus.error && (
                      <p className="mt-2 text-red-300">Error: {reelStatus.error}</p>
                    )}
                  </div>
                )}
              </div>
            </section>
          )}

          {articleId && (
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-semibold">Revision history</h2>
              <div className="mt-4 space-y-3">
                {revisions.length === 0 && <p className="text-sm text-zinc-500">No revisions yet.</p>}
                {revisions.map((revision) => (
                  <div key={revision.id} className="rounded-xl border border-zinc-800 bg-zinc-950 p-4">
                    <div className="flex items-center justify-between gap-3 text-sm text-zinc-400">
                      <span>{revision.user.name}</span>
                      <span>{new Date(revision.created_at).toLocaleString()}</span>
                    </div>
                    {revision.revision_note && <p className="mt-2 text-sm text-zinc-300">{revision.revision_note}</p>}
                    <button
                      type="button"
                      onClick={() => restoreRevision(revision.id)}
                      className="mt-3 rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-400"
                    >
                      Restore revision
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
