"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";

type ApiPage<T> = { data: T[] };
type LearningPath = { id: number; title: string; slug: string; category: string; level: string; status: string; lessons_count?: number };
type LearningLesson = { id: number; title: string; slug: string; status: string; sort_order: number; learning_path?: { title: string } };
type SkillGuide = { id: number; title: string; slug: string; category: string; career_stage: string; status: string };

const emptyPath = {
  title: "",
  category: "Prompt Engineering",
  level: "beginner",
  description: "",
  outcomes: "",
  audience: "",
  duration_minutes: "30",
  is_featured: true,
  status: "published",
};

const emptyLesson = {
  learning_path_id: "",
  title: "",
  summary: "",
  content: "",
  action_steps: "",
  resources: "",
  sort_order: "1",
  duration_minutes: "8",
  is_free: true,
  status: "published",
};

const emptyGuide = {
  title: "",
  category: "AI Jobs",
  career_stage: "beginner",
  summary: "",
  body: "",
  skills: "",
  tools: "",
  projects: "",
  roadmap: "",
  faqs: "",
  is_featured: true,
  status: "published",
};

function lines(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

export default function LearningAdminPage() {
  const { token, ready } = useAuth();
  const [paths, setPaths] = useState<LearningPath[]>([]);
  const [lessons, setLessons] = useState<LearningLesson[]>([]);
  const [guides, setGuides] = useState<SkillGuide[]>([]);
  const [pathForm, setPathForm] = useState(emptyPath);
  const [lessonForm, setLessonForm] = useState(emptyLesson);
  const [guideForm, setGuideForm] = useState(emptyGuide);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && token) loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token]);

  async function loadAll() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [pathRes, lessonRes, guideRes] = await Promise.all([
        api<ApiPage<LearningPath>>("/admin/learning/paths", {}, token),
        api<ApiPage<LearningLesson>>("/admin/learning/lessons", {}, token),
        api<ApiPage<SkillGuide>>("/admin/learning/skill-guides", {}, token),
      ]);
      setPaths(pathRes.data || []);
      setLessons(lessonRes.data || []);
      setGuides(guideRes.data || []);
      if (!lessonForm.learning_path_id && pathRes.data?.[0]) {
        setLessonForm((prev) => ({ ...prev, learning_path_id: String(pathRes.data[0].id) }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load learning content.");
    } finally {
      setLoading(false);
    }
  }

  async function savePath() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/learning/paths", {
        method: "POST",
        body: JSON.stringify({
          ...pathForm,
          outcomes: lines(pathForm.outcomes),
          audience: lines(pathForm.audience),
          duration_minutes: Number(pathForm.duration_minutes || 30),
          published_at: new Date().toISOString(),
        }),
      }, token);
      setPathForm(emptyPath);
      setMessage("Learning path saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save learning path.");
    }
  }

  async function saveLesson() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/learning/lessons", {
        method: "POST",
        body: JSON.stringify({
          ...lessonForm,
          learning_path_id: Number(lessonForm.learning_path_id),
          action_steps: lines(lessonForm.action_steps),
          resources: lines(lessonForm.resources),
          sort_order: Number(lessonForm.sort_order || 1),
          duration_minutes: Number(lessonForm.duration_minutes || 8),
          published_at: new Date().toISOString(),
        }),
      }, token);
      setLessonForm({ ...emptyLesson, learning_path_id: lessonForm.learning_path_id });
      setMessage("Lesson saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save lesson.");
    }
  }

  async function saveGuide() {
    if (!token) return;
    setMessage(null);
    setError(null);
    try {
      await api("/admin/learning/skill-guides", {
        method: "POST",
        body: JSON.stringify({
          ...guideForm,
          skills: lines(guideForm.skills),
          tools: lines(guideForm.tools),
          projects: lines(guideForm.projects),
          roadmap: lines(guideForm.roadmap),
          faqs: lines(guideForm.faqs).map((line) => {
            const [question, answer] = line.split("|").map((part) => part?.trim());
            return { question, answer };
          }),
          published_at: new Date().toISOString(),
        }),
      }, token);
      setGuideForm(emptyGuide);
      setMessage("Skill guide saved.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save skill guide.");
    }
  }

  return (
    <main className="p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">AI Learning</h1>
          <p className="mt-2 text-sm text-zinc-400">Create learning paths and lessons for repeat visits, skills traffic, and retention.</p>
        </div>
        <button onClick={loadAll} disabled={loading} className="rounded-2xl border border-zinc-700 px-4 py-2 text-sm text-zinc-200 disabled:opacity-50">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {message && <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">{message}</div>}
      {error && <div className="mt-6 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>}

      <section className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Learning Path</h2>
          <Field label="Title" value={pathForm.title} onChange={(title) => setPathForm({ ...pathForm, title })} />
          <Field label="Category" value={pathForm.category} onChange={(category) => setPathForm({ ...pathForm, category })} />
          <Field label="Level" value={pathForm.level} onChange={(level) => setPathForm({ ...pathForm, level })} />
          <TextArea label="Description" value={pathForm.description} onChange={(description) => setPathForm({ ...pathForm, description })} />
          <TextArea label="Outcomes, one per line" value={pathForm.outcomes} onChange={(outcomes) => setPathForm({ ...pathForm, outcomes })} />
          <TextArea label="Audience, one per line" value={pathForm.audience} onChange={(audience) => setPathForm({ ...pathForm, audience })} />
          <Field label="Duration minutes" value={pathForm.duration_minutes} onChange={(duration_minutes) => setPathForm({ ...pathForm, duration_minutes })} />
          <button onClick={savePath} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Save Learning Path</button>
        </div>

        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
          <h2 className="text-xl font-semibold">Lesson</h2>
          <label className="mt-4 block text-sm text-zinc-400">
            Learning path
            <select value={lessonForm.learning_path_id} onChange={(event) => setLessonForm({ ...lessonForm, learning_path_id: event.target.value })} className="mt-2 w-full rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm text-white">
              <option value="">Select path</option>
              {paths.map((path) => <option key={path.id} value={path.id}>{path.title}</option>)}
            </select>
          </label>
          <Field label="Title" value={lessonForm.title} onChange={(title) => setLessonForm({ ...lessonForm, title })} />
          <TextArea label="Summary" value={lessonForm.summary} onChange={(summary) => setLessonForm({ ...lessonForm, summary })} />
          <TextArea label="Content" value={lessonForm.content} onChange={(content) => setLessonForm({ ...lessonForm, content })} rows={10} />
          <TextArea label="Action steps, one per line" value={lessonForm.action_steps} onChange={(action_steps) => setLessonForm({ ...lessonForm, action_steps })} />
          <TextArea label="Resources, one per line" value={lessonForm.resources} onChange={(resources) => setLessonForm({ ...lessonForm, resources })} />
          <Field label="Sort order" value={lessonForm.sort_order} onChange={(sort_order) => setLessonForm({ ...lessonForm, sort_order })} />
          <button onClick={saveLesson} className="mt-4 w-full rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Save Lesson</button>
        </div>
      </section>

      <section className="mt-8 rounded-3xl border border-zinc-800 bg-zinc-950 p-6">
        <h2 className="text-xl font-semibold">AI Jobs / Skills Guide</h2>
        <div className="grid gap-4 xl:grid-cols-2">
          <div>
            <Field label="Title" value={guideForm.title} onChange={(title) => setGuideForm({ ...guideForm, title })} />
            <Field label="Category" value={guideForm.category} onChange={(category) => setGuideForm({ ...guideForm, category })} />
            <Field label="Career stage" value={guideForm.career_stage} onChange={(career_stage) => setGuideForm({ ...guideForm, career_stage })} />
            <TextArea label="Summary" value={guideForm.summary} onChange={(summary) => setGuideForm({ ...guideForm, summary })} />
            <TextArea label="Body" value={guideForm.body} onChange={(body) => setGuideForm({ ...guideForm, body })} rows={8} />
          </div>
          <div>
            <TextArea label="Skills, one per line" value={guideForm.skills} onChange={(skills) => setGuideForm({ ...guideForm, skills })} />
            <TextArea label="Tools, one per line" value={guideForm.tools} onChange={(tools) => setGuideForm({ ...guideForm, tools })} />
            <TextArea label="Projects, one per line" value={guideForm.projects} onChange={(projects) => setGuideForm({ ...guideForm, projects })} />
            <TextArea label="Roadmap steps, one per line" value={guideForm.roadmap} onChange={(roadmap) => setGuideForm({ ...guideForm, roadmap })} />
            <TextArea label="FAQs: question | answer" value={guideForm.faqs} onChange={(faqs) => setGuideForm({ ...guideForm, faqs })} />
          </div>
        </div>
        <button onClick={saveGuide} className="mt-4 rounded-2xl bg-orange-500 px-5 py-3 font-semibold text-white">Save Skill Guide</button>
      </section>

      <section className="mt-8 grid gap-6 xl:grid-cols-3">
        <List title="Learning Paths" items={paths.map((item) => `${item.title} - ${item.level} - ${item.lessons_count ?? 0} lessons`)} />
        <List title="Lessons" items={lessons.map((item) => `${item.title} - ${item.learning_path?.title ?? "Path"}`)} />
        <List title="Skill Guides" items={guides.map((item) => `${item.title} - ${item.career_stage}`)} />
      </section>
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
        {items.length ? items.slice(0, 12).map((item) => <div key={item} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">{item}</div>) : <p className="text-zinc-500">No items yet.</p>}
      </div>
    </div>
  );
}
