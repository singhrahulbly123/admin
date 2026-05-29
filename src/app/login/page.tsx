"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

const REGISTER_ROLES = [
  { value: "journalist", label: "Journalist - Write and draft articles" },
  { value: "editor", label: "Editor - Review and publish" },
  { value: "seo_manager", label: "SEO Manager - Manage metadata and SEO" },
  { value: "ai_reviewer", label: "AI Reviewer - Review AI content" },
];

export default function LoginPage() {
  const { loginWithToken } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("journalist");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await api<{ token: string }>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        loginWithToken(res.token);
        window.location.href = "/";
      } else {
        const res = await api<{ token: string; user: { role: string } }>("/auth/register", {
          method: "POST",
          body: JSON.stringify({ name, email, password, role }),
        });
        loginWithToken(res.token);
        window.location.href = "/";
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
        <h1 className="text-2xl font-bold text-orange-400">Global AI News Admin</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {mode === "login" ? "Sign in to editorial dashboard" : "Create your newsroom account"}
        </p>

        <div className="mt-6 flex rounded-xl border border-zinc-700 p-1">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold ${mode === "login" ? "bg-orange-500 text-white" : "text-zinc-400"}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 rounded-lg py-2 text-sm font-semibold ${mode === "signup" ? "bg-orange-500 text-white" : "text-zinc-400"}`}
          >
            Sign up
          </button>
        </div>

        {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          {mode === "signup" && (
            <input
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2"
              placeholder="Full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}
          <input
            type="email"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            type="password"
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2"
            placeholder="Password (min 8 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
          />
          {mode === "signup" && (
            <div>
              <label className="text-xs text-zinc-500">Role</label>
              <select
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-2 text-sm"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {REGISTER_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-zinc-500">
                Super Admin can only be assigned by an existing admin from the Users page.
              </p>
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-orange-500 py-2 font-semibold text-white disabled:opacity-50"
          >
            {loading ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>

        <div className="mt-6 rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-xs text-zinc-400">
          <p className="font-semibold text-zinc-300">Available roles</p>
          <ul className="mt-2 list-disc space-y-1 pl-4">
            <li>Super Admin - full platform control</li>
            <li>Editor - review & publish</li>
            <li>Journalist - write articles</li>
            <li>SEO Manager - SEO & metadata</li>
            <li>AI Reviewer - AI content QA</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
