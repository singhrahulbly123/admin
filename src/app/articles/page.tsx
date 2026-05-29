"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, getToken } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

interface Article {
  id: number;
  title: string;
  slug: string;
  status: string;
  published_at?: string;
}

export default function ArticlesPage() {
  const { token, ready } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!token) return;

    setLoading(true);
    setError(null);
    const query = statusFilter === "all" ? "" : `?status=${statusFilter}`;
    api<{ data: Article[] }>(`/admin/articles${query}`, {}, token)
      .then((r) => setArticles(r.data ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load articles."))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!ready || !token) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, token, ready]);

  return (
    <main className="p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Articles CMS</h1>
          <p className="mt-1 text-sm text-zinc-500">Draft, review, and publish stories from the admin panel.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/articles/new" className="rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400">
            + New Article
          </Link>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="ml-2 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-200"
          >
            <option value="all">All articles</option>
            <option value="review">Review Queue</option>
            <option value="draft">Drafts</option>
            <option value="published">Published</option>
            <option value="scheduled">Scheduled</option>
          </select>
          <button onClick={load} className="ml-2 rounded-lg border border-zinc-800 px-3 py-2 text-sm text-zinc-200">{loading ? 'Loading...' : 'Refresh'}</button>
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-red-700 bg-red-950/30 p-4 text-sm text-red-200">
          {error}
        </div>
      )}
      <div className="mt-6 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-900 text-zinc-400">
            <tr>
              <th className="p-3">Title</th>
              <th className="p-3">Status</th>
              <th className="p-3">Published</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {articles.length === 0 && !loading ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-sm text-zinc-400">
                  No articles found for the selected filter.
                </td>
              </tr>
            ) : (
              articles.map((a) => (
                <tr key={a.id} className="border-t border-zinc-800 hover:bg-zinc-900">
                  <td className="p-3 font-medium">{a.title}</td>
                  <td className="p-3 capitalize">{a.status}</td>
                  <td className="p-3 text-zinc-500">{a.published_at ?? "—"}</td>
                  <td className="p-3">
                    <div className="flex gap-2">
                      <Link href={`/articles/${a.id}`} className="rounded-lg bg-orange-500 px-3 py-1 text-sm text-white hover:bg-orange-400">
                        Edit
                      </Link>
                      <button
                        onClick={async () => {
                          if (!confirm("Are you sure you want to delete this article?")) return;
                          const token = getToken();
                          if (!token) return;
                          await api(`/admin/articles/${a.id}`, { method: 'DELETE' }, token);
                          load();
                        }}
                        className="rounded-lg bg-red-600 px-3 py-1 text-sm text-white hover:bg-red-500"
                      >
                        Delete
                      </button>
                      {statusFilter === 'review' && (
                        <>
                          <button
                            onClick={async () => {
                              const token = getToken();
                              if (!token) return;
                              await api(`/admin/articles/${a.id}/approve`, { method: 'POST' }, token);
                              load();
                            }}
                            className="rounded-lg bg-green-600 px-3 py-1 text-sm text-white hover:bg-green-500"
                          >
                            Approve
                          </button>
                          <button
                            onClick={async () => {
                              const token = getToken();
                              if (!token) return;
                              await api(`/admin/articles/${a.id}/reject`, { method: 'POST', body: JSON.stringify({ reason: 'Reviewed and rejected' }) }, token);
                              load();
                            }}
                            className="rounded-lg bg-red-600 px-3 py-1 text-sm text-white hover:bg-red-500"
                          >
                            Reject
                          </button>
                          <button
                            onClick={async () => {
                              const token = getToken();
                              if (!token) return;
                              await api(`/admin/articles/${a.id}/assign`, { method: 'POST' }, token);
                              load();
                            }}
                            className="rounded-lg border border-zinc-700 px-3 py-1 text-sm text-zinc-200 hover:bg-zinc-800"
                          >
                            Assign to me
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
