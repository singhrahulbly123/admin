"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

const roleOptions = [
  { value: "super_admin", label: "Super Admin" },
  { value: "editor", label: "Editor" },
  { value: "journalist", label: "Journalist" },
  { value: "seo_manager", label: "SEO Manager" },
  { value: "ai_reviewer", label: "AI Reviewer" },
];

type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  is_verified_author?: boolean;
};

type UsersResponse = {
  data: User[] | {
    data?: User[];
    last_page?: number;
  };
};

export default function UsersPage() {
  const { token, ready } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "journalist" });
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState<number | null>(null);

  useEffect(() => {
    if (ready && token) refreshUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, ready, token]);

  const refreshUsers = async (q = "", p = page) => {
    if (!token) return;
    const res = await api<UsersResponse>(`/admin/users?query=${encodeURIComponent(q)}&page=${p}`, {}, token);
    // Support Laravel paginator structure: res.data.data (items) or res.data as array
    const items = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
    setUsers(items ?? []);
    setLastPage(Array.isArray(res.data) ? null : (res.data?.last_page ?? null));
  };

  const updateRole = async (id: number, role: string) => {
    if (!token) return;
    await api(`/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    }, token);
    setMessage("Role updated.");
    refreshUsers(query);
  };

  const toggleVerified = async (id: number, current: boolean) => {
    if (!token) return;
    await api(`/admin/users/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_verified_author: !current }),
    }, token);
    setMessage("User updated.");
    refreshUsers(query);
  };

  const deleteUser = async (id: number) => {
    if (!confirm('Delete user? This action is irreversible.')) return;
    if (!token) return;
    await api(`/admin/users/${id}`, { method: 'DELETE' }, token);
    setMessage('User removed.');
    refreshUsers(query);
  };

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;

    try {
      await api("/admin/users", {
        method: "POST",
        body: JSON.stringify(newUser),
      }, token);
      setMessage("User created.");
      setNewUser({ name: "", email: "", password: "", role: "journalist" });
      refreshUsers();
    } catch {
      setMessage("Failed to create user.");
    }
  };

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    refreshUsers(query, 1);
  };

  return (
    <main className="p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Users & Roles</h1>
          <p className="mt-1 text-sm text-zinc-500">Manage editorial roles, AI reviewers, and admin access.</p>
        </div>
      </div>

      {message && <div className="mt-6 rounded-xl border border-orange-500 bg-orange-950/30 p-4 text-orange-200">{message}</div>}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="text-xl font-semibold">Role assignments</h2>
          <form onSubmit={onSearch} className="mt-4 flex items-center gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or email"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
            />
            <button type="submit" className="rounded-lg bg-zinc-800 px-3 py-2 text-sm text-zinc-200">Search</button>
          </form>

          <div className="mt-4 overflow-hidden rounded-xl border border-zinc-800">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400">
                <tr>
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Verified</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-t border-zinc-800 hover:bg-zinc-900">
                    <td className="p-3">{user.name}</td>
                    <td className="p-3 text-zinc-400">{user.email}</td>
                    <td className="p-3">
                      <select
                        value={user.role}
                        onChange={(event) => updateRole(user.id, event.target.value)}
                        className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                      >
                        {roleOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={user.is_verified_author ?? false}
                        onChange={() => toggleVerified(user.id, user.is_verified_author ?? false)}
                      />
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => deleteUser(user.id)}
                        className="rounded-lg bg-red-700 px-3 py-1 text-sm text-white"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <div className="text-sm text-zinc-400">Page {page}{lastPage ? ` of ${lastPage}` : ''}</div>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} className="rounded px-3 py-1 bg-zinc-800">Prev</button>
              <button onClick={() => setPage((p) => p + 1)} className="rounded px-3 py-1 bg-zinc-800">Next</button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="text-xl font-semibold">Create user</h2>
          <form onSubmit={createUser} className="mt-5 space-y-4">
            {[
              { label: "Name", value: newUser.name, name: "name" },
              { label: "Email", value: newUser.email, name: "email", type: "email" },
              { label: "Password", value: newUser.password, name: "password", type: "password" },
            ].map((field) => (
              <label key={field.name} className="block text-sm text-zinc-300">
                <span className="text-zinc-400">{field.label}</span>
                <input
                  type={field.type ?? "text"}
                  value={field.value}
                  onChange={(event) => setNewUser((current) => ({ ...current, [field.name]: event.target.value }))}
                  className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
                />
              </label>
            ))}
            <label className="block text-sm text-zinc-300">
              <span className="text-zinc-400">Role</span>
              <select
                value={newUser.role}
                onChange={(event) => setNewUser((current) => ({ ...current, role: event.target.value }))}
                className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100"
              >
                {roleOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="w-full rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400">
              Create user
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
