import Link from "next/link";

export default function SeoPage() {
  return (
    <main className="p-8">
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-3xl font-bold">SEO Workspace</h1>
          <p className="mt-2 text-zinc-400">
            Optimize article metadata, preview titles and descriptions, and keep SEO workflows in the admin panel.
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <h2 className="text-xl font-semibold">How to optimize content</h2>
          <ul className="mt-4 space-y-3 text-sm text-zinc-300">
            <li>1. Open an article from <Link href="/articles" className="text-orange-400 underline">Articles</Link>.</li>
            <li>2. Use AI Rewrite to sharpen your headline, excerpt, and body.</li>
            <li>3. Use Translate for multilingual publishing and preserve article structure.</li>
            <li>4. Schedule or publish once your SEO fields and image are ready.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <h3 className="text-lg font-semibold">SEO page purpose</h3>
          <p className="mt-2 text-zinc-400">
            This workspace centralizes editorial and SEO guidance. The AI-driven article editor and workflow screens now provide the full CMS and SEO experience.
          </p>
        </div>
      </div>
    </main>
  );
}
