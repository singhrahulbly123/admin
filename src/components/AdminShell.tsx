"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, FileText, Flame, Gauge, LogOut, Sparkles, TrendingUp, Users } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/articles", label: "Articles", icon: FileText },
  { href: "/ai", label: "AI Workspace", icon: Sparkles },
  { href: "/growth", label: "Growth Hub", icon: Flame },
  { href: "/discover", label: "Discover", icon: Gauge },
  { href: "/learning", label: "Learning", icon: BookOpen },
  { href: "/seo", label: "SEO", icon: TrendingUp },
  { href: "/settings", label: "Settings", icon: null },
  { href: "/users", label: "Users", icon: Users },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { logout } = useAuth();

  return (
    <div className="min-h-screen">
      <aside className="fixed left-0 top-0 z-40 h-full w-56 border-r border-zinc-800 bg-zinc-900/95 p-4 backdrop-blur">
        <p className="font-bold text-orange-400">AI News Admin</p>
        <nav className="mt-8 space-y-1 text-sm">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              prefetch={false}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-2 transition",
                pathname === href ? "bg-zinc-800 text-white" : "text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-200"
              )}
            >
              {Icon ? <Icon className="h-4 w-4 shrink-0" /> : <span className="h-4 w-4 shrink-0 rounded bg-orange-400" />}
              {label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          onClick={() => {
            logout();
            window.location.href = "/login";
          }}
          className="mt-8 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-zinc-400 hover:bg-zinc-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </aside>
      <div className="pl-56">{children}</div>
    </div>
  );
}
