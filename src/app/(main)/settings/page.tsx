"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/context/auth-context";
import { 
  ShieldCheck, 
  Lock, 
  Unlock, 
  Server, 
  AlertCircle, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  PlusCircle, 
  Cpu, 
  Radio, 
  HardDrive, 
  Terminal,
  Eraser,
  Sparkles
} from "lucide-react";

type Setting = {
  key: string;
  value: string | null;
  sensitive?: boolean;
  has_value?: boolean;
  source?: "db" | "env" | "none";
};

const keyDescriptions: Record<string, string> = {
  OPENAI_API_KEY: "Used by GPT-4o-mini to write, translate, rewrite articles, and perform content quality reviews.",
  GEMINI_API_KEY: "Used by Gemini-2.0-Flash for multi-modal generations, fast drafting, and backup AI workflows.",
  GROQ_API_KEY: "Used by Llama-3.3-70b-versatile for high-speed, cost-effective content generations.",
  ELEVENLABS_API_KEY: "Used to synthesize realistic audio voiceovers for articles and video reels.",
  ELEVENLABS_VOICE_ID: "The specific voice identifier used for ElevenLabs voice generation.",
  ONESIGNAL_APP_ID: "Used to deliver push notifications to users' browsers/devices to grow web traffic.",
  ONESIGNAL_REST_API_KEY: "Authenticates secure push notification requests dispatched from the backend.",
  CLOUDFLARE_API_TOKEN: "Clears edge caches instantly when articles are updated or published.",
  CLOUDFLARE_ZONE_ID: "Identifies the target Cloudflare domain zone to invalidate or proxy image traffic.",
  AWS_ACCESS_KEY_ID: "Authenticates media storage writes to Amazon S3 buckets.",
  AWS_SECRET_ACCESS_KEY: "Secure credential to write assets to AWS S3 bucket storage.",
  MEILISEARCH_KEY: "Authorizes indexing and search requests on the local Meilisearch engine.",
  FFMPEG_PATH: "Location of the ffmpeg executable on the host system, used for video reel encoding.",
};

const recommendedKeys = [
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "GROQ_API_KEY",
  "ELEVENLABS_API_KEY",
  "ELEVENLABS_VOICE_ID",
  "ONESIGNAL_APP_ID",
  "ONESIGNAL_REST_API_KEY",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_ZONE_ID",
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "MEILISEARCH_KEY",
  "FFMPEG_PATH",
];

const groups = {
  ai: ["OPENAI_API_KEY", "GEMINI_API_KEY", "GROQ_API_KEY", "ELEVENLABS_API_KEY", "ELEVENLABS_VOICE_ID"],
  cdn: ["ONESIGNAL_APP_ID", "ONESIGNAL_REST_API_KEY", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID"],
  storage: ["AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "MEILISEARCH_KEY", "FFMPEG_PATH"]
};

export default function SettingsPage() {
  const { token, ready } = useAuth();
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [testingKeys, setTestingKeys] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Custom new setting states
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [isAddingNew, setIsAddingNew] = useState(false);

  // Tabs state
  const [activeTab, setActiveTab] = useState<"ai" | "cdn" | "storage" | "all" | "custom">("ai");

  // Inline editing states for sensitive / locked keys
  const [editingKeys, setEditingKeys] = useState<Record<string, boolean>>({});
  const [tempValues, setTempValues] = useState<Record<string, string>>({});

  // Active testing status feedback
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; error?: string; key_configured?: boolean }> | null>(null);

  useEffect(() => {
    if (ready && token) loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, token]);

  async function loadSettings() {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ settings: Setting[] }>("/admin/settings", {}, token);
      setSettings(res.settings || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load settings.");
    } finally {
      setLoading(false);
    }
  }

  async function saveSetting(key: string, value: string | null) {
    if (!token) return;
    setSavingKey(key);
    setMessage(null);
    setError(null);

    try {
      const body = JSON.stringify({ key, value });
      const res = await api<{ setting: Setting }>("/admin/settings", { method: "POST", body }, token);
      
      setSettings((prev) => {
        const exists = prev.some((setting) => setting.key === key);
        return exists
          ? prev.map((setting) => (setting.key === key ? res.setting : setting))
          : [...prev, res.setting].sort((a, b) => a.key.localeCompare(b.key));
      });
      
      // Reset inline editing state
      setEditingKeys(prev => ({ ...prev, [key]: false }));
      setTempValues(prev => ({ ...prev, [key]: "" }));
      
      setMessage(`Saved configuration for ${key} successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to save ${key}.`);
    } finally {
      setSavingKey(null);
    }
  }

  async function deleteSetting(key: string) {
    if (!token) return;
    if (!confirm(`Are you sure you want to revert ${key}? This will remove it from the database settings table and fall back to the .env file value if configured.`)) {
      return;
    }
    
    setSavingKey(key);
    setMessage(null);
    setError(null);

    try {
      const body = JSON.stringify({ key, value: null });
      const res = await api<{ setting: Setting }>("/admin/settings", { method: "POST", body }, token);
      
      setSettings((prev) => {
        return prev.map((setting) => (setting.key === key ? res.setting : setting));
      });
      
      setEditingKeys(prev => ({ ...prev, [key]: false }));
      setTempValues(prev => ({ ...prev, [key]: "" }));
      setMessage(`Reverted ${key} to default environment settings successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to delete setting ${key}.`);
    } finally {
      setSavingKey(null);
    }
  }

  async function testProviderKeys() {
    if (!token) return;
    setTestingKeys(true);
    setMessage(null);
    setError(null);
    setTestResults(null);
    try {
      const res = await api<{ providers: Record<string, { ok: boolean; error?: string; key_configured?: boolean }> }>(
        "/admin/ai/providers/status",
        { method: "GET" },
        token
      );
      setTestResults(res.providers || {});
      
      const anyFailed = Object.values(res.providers || {}).some(p => !p.ok);
      if (anyFailed) {
        setError("Some AI keys failed verification. Check the results below.");
      } else {
        setMessage("All configured AI keys verified successfully! 🚀");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Provider test failed.");
    } finally {
      setTestingKeys(false);
    }
  }

  async function addSetting() {
    if (!newKey.trim()) {
      setError("Please add a setting key name.");
      return;
    }

    const keyName = newKey.trim().toUpperCase().replace(/[^A-Z0-9_\.]/g, "");
    await saveSetting(keyName, newValue);
    setNewKey("");
    setNewValue("");
    setIsAddingNew(false);
    await loadSettings();
  }

  // Filter settings by active tab
  const filteredSettings = settings.filter((s) => {
    const key = s.key.toUpperCase();
    if (activeTab === "ai") return groups.ai.includes(key);
    if (activeTab === "cdn") return groups.cdn.includes(key);
    if (activeTab === "storage") return groups.storage.includes(key);
    if (activeTab === "custom") return !groups.ai.includes(key) && !groups.cdn.includes(key) && !groups.storage.includes(key);
    return true; // "all"
  });

  return (
    <main className="min-h-screen p-8 text-zinc-100 bg-zinc-950">
      {/* Top Banner / Header */}
      <div className="relative overflow-hidden rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-8 backdrop-blur-xl">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-orange-500/10 blur-3xl" />
        <div className="absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-amber-500/5 blur-3xl" />
        
        <div className="flex flex-wrap items-center justify-between gap-6 relative z-10">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-orange-400 to-amber-200 bg-clip-text text-transparent">
              Site Settings & Credentials
            </h1>
            <p className="mt-2 text-sm text-zinc-400 max-w-2xl">
              Manage secure API keys, audio voice configurations, cloud storage bucket details, and CDN keys. 
              The system prioritizes Database settings, seamlessly falling back to local <code className="text-orange-300 font-mono">.env</code> values.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={testProviderKeys}
              disabled={testingKeys || loading}
              className="flex items-center gap-2 rounded-2xl border border-orange-500/40 bg-orange-500/10 px-5 py-3 text-sm font-bold text-orange-400 hover:bg-orange-500/20 active:scale-95 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${testingKeys ? "animate-spin" : ""}`} />
              {testingKeys ? "Verifying..." : "Test AI Connections"}
            </button>
            <button
              type="button"
              onClick={() => setIsAddingNew(!isAddingNew)}
              className="flex items-center gap-2 rounded-2xl bg-orange-500 px-5 py-3 text-sm font-bold text-white hover:bg-orange-600 active:scale-95 transition-all"
            >
              <PlusCircle className="h-4 w-4" />
              Add Key
            </button>
          </div>
        </div>
      </div>

      {/* Global Message / Error alerts */}
      <div className="mt-6 space-y-4">
        {message && (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-400 backdrop-blur">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold">Success</p>
              <p className="mt-1 text-zinc-300">{message}</p>
            </div>
          </div>
        )}
        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400 backdrop-blur">
            <XCircle className="h-5 w-5 shrink-0 text-red-400" />
            <div>
              <p className="font-semibold">Alert</p>
              <p className="mt-1 text-zinc-300">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Live AI Test Logs Panel */}
      {testResults && (
        <div className="mt-6 rounded-3xl border border-zinc-800 bg-zinc-900/20 p-6 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-4">
            <h3 className="text-lg font-bold flex items-center gap-2 text-zinc-200">
              <Terminal className="h-5 w-5 text-orange-400" />
              AI Connection Health logs
            </h3>
            <button 
              type="button" 
              onClick={() => setTestResults(null)}
              className="text-xs text-zinc-500 hover:text-zinc-300"
            >
              Dismiss Logs
            </button>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {Object.entries(testResults).map(([provider, res]) => (
              <div 
                key={provider} 
                className={`rounded-2xl border p-4 transition-all ${
                  res.ok 
                    ? "border-emerald-500/20 bg-emerald-500/5" 
                    : "border-red-500/20 bg-red-500/5"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm uppercase tracking-wider text-zinc-300">{provider}</span>
                  <span className={`inline-block h-2 w-2 rounded-full ${res.ok ? "bg-emerald-400 shadow-[0_0_10px_#34d399]" : "bg-red-400"}`} />
                </div>
                <div className="mt-3">
                  <div className="flex items-center gap-1.5">
                    {res.ok ? (
                      <span className="text-xs font-semibold text-emerald-400">Connection Successful</span>
                    ) : (
                      <span className="text-xs font-semibold text-red-400">Connection Failed</span>
                    )}
                  </div>
                  {res.error && (
                    <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed font-mono bg-black/30 p-2 rounded-lg break-words">
                      {res.error}
                    </p>
                  )}
                  <p className="mt-2 text-[10px] text-zinc-500">
                    Source: {res.key_configured ? "Configured & active" : "Not configured"}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add New Key Expandable Drawer */}
      {isAddingNew && (
        <div className="mt-6 rounded-3xl border border-orange-500/20 bg-orange-500/5 p-6 backdrop-blur-md">
          <div className="flex items-center gap-2 border-b border-orange-500/10 pb-3">
            <PlusCircle className="h-5 w-5 text-orange-400" />
            <h2 className="text-lg font-bold text-orange-300">Add Custom Setting Parameter</h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Create an arbitrary variable parameter. Keys must contain only capitals, numbers, underscores or dots (e.g., <code className="text-zinc-300">MY_CUSTOM_TOKEN</code>).
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-zinc-400 font-semibold uppercase tracking-wider">Parameter Key</label>
              <input
                className="rounded-2xl border border-zinc-700 bg-zinc-900/50 px-4 py-3 text-sm focus:border-orange-500 focus:outline-none transition-colors"
                placeholder="e.g. EXTRA_API_SECRET"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value.toUpperCase())}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-zinc-400 font-semibold uppercase tracking-wider">Parameter Value</label>
              <input
                className="rounded-2xl border border-zinc-700 bg-zinc-900/50 px-4 py-3 text-sm focus:border-orange-500 focus:outline-none transition-colors"
                placeholder="Enter value"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
              />
            </div>
          </div>
          
          <div className="mt-4 flex flex-wrap gap-2 items-center">
            <span className="text-xs text-zinc-500 font-medium">Recommended quick keys:</span>
            {recommendedKeys
              .filter(k => !settings.some(s => s.key === k))
              .slice(0, 5)
              .map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setNewKey(key)}
                  className="rounded-full border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-400 hover:border-orange-500/50 hover:text-zinc-200 transition-colors"
                >
                  {key}
                </button>
            ))}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAddingNew(false)}
              className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={addSetting}
              disabled={savingKey !== null}
              className="rounded-xl bg-orange-500 px-5 py-2 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {savingKey ? "Adding..." : "Add Parameter"}
            </button>
          </div>
        </div>
      )}

      {/* Tabs Selection Row */}
      <div className="mt-8 flex flex-wrap border-b border-zinc-800/80 pb-px gap-1">
        {[
          { id: "ai", label: "AI & Audio", icon: Cpu },
          { id: "cdn", label: "Traffic & Push", icon: Radio },
          { id: "storage", label: "Storage & Search", icon: HardDrive },
          { id: "all", label: "All Parameters", icon: Server },
          { id: "custom", label: "Custom Keys", icon: Sparkles }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as "ai" | "cdn" | "storage" | "all" | "custom")}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-bold border-b-2 transition-all relative ${
                isActive 
                  ? "border-orange-500 text-orange-400" 
                  : "border-transparent text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-orange-500 shadow-[0_0_10px_#f97316]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Current Settings List */}
      <div className="mt-6 space-y-4">
        {loading ? (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/10 p-12 text-center">
            <RefreshCw className="mx-auto h-8 w-8 animate-spin text-orange-400" />
            <p className="mt-4 text-sm text-zinc-400">Retrieving system settings from Database & Env...</p>
          </div>
        ) : filteredSettings.length === 0 ? (
          <div className="rounded-3xl border border-zinc-800 bg-zinc-900/10 p-12 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-zinc-600" />
            <p className="mt-4 text-sm text-zinc-400 font-medium">No configuration keys loaded in this tab.</p>
            {activeTab === "custom" && (
              <button
                onClick={() => setIsAddingNew(true)}
                className="mt-4 text-xs font-bold text-orange-400 hover:text-orange-300 underline"
              >
                Create your first custom database variable key
              </button>
            )}
          </div>
        ) : (
          filteredSettings.map((setting) => {
            const isEditing = editingKeys[setting.key];
            const displayVal = setting.value ?? "";
            
            // Build visual badge indicators for current key source status
            let badgeClass = "bg-zinc-800/80 text-zinc-400 border border-zinc-700/50";
            let sourceLabel = "Not Configured";
            let bulletClass = "bg-zinc-600";
            
            if (setting.source === "db") {
              badgeClass = "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20";
              sourceLabel = "Database Active";
              bulletClass = "bg-emerald-400 shadow-[0_0_8px_#10b981]";
            } else if (setting.source === "env") {
              badgeClass = "bg-blue-500/10 text-blue-400 border border-blue-500/20";
              sourceLabel = "Env Fallback";
              bulletClass = "bg-blue-400 shadow-[0_0_8px_#3b82f6]";
            }

            return (
              <div 
                key={setting.key} 
                className="group relative rounded-2xl border border-zinc-800/80 bg-zinc-900/20 p-5 backdrop-blur transition-all hover:bg-zinc-900/40 hover:border-zinc-700/50"
              >
                <div className="grid gap-4 items-start sm:grid-cols-[1fr_auto]">
                  {/* Info details / key metadata */}
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-base font-bold text-zinc-200 tracking-wider">
                        {setting.key}
                      </span>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeClass}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${bulletClass}`} />
                        {sourceLabel}
                      </span>
                      {setting.sensitive && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase font-bold text-zinc-500 bg-zinc-950 px-2 py-0.5 rounded border border-zinc-800">
                          <Lock className="h-2.5 w-2.5 text-zinc-600" />
                          Sensitive Secret
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-xs text-zinc-400 leading-relaxed max-w-3xl">
                      {keyDescriptions[setting.key] ?? "Custom configuration value managed by settings database."}
                    </p>
                  </div>

                  {/* Actions (Revert fallback) */}
                  {setting.source === "db" && (
                    <button
                      type="button"
                      title="Clear database value and revert to environment file defaults"
                      onClick={() => deleteSetting(setting.key)}
                      disabled={savingKey === setting.key}
                      className="flex items-center gap-1 rounded-xl bg-zinc-800/50 border border-zinc-700/50 hover:bg-red-500/10 hover:text-red-400 hover:border-red-500/30 px-3.5 py-2 text-xs text-zinc-400 transition-all font-semibold"
                    >
                      <Eraser className="h-3.5 w-3.5" />
                      Revert Fallback
                    </button>
                  )}
                </div>

                {/* Secure/Input editing component box */}
                <div className="mt-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                  <div className="relative flex-grow">
                    {setting.sensitive && setting.has_value && !isEditing ? (
                      /* Masked Locked state display */
                      <div className="flex items-center justify-between w-full rounded-2xl border border-zinc-800/80 bg-zinc-950/80 px-4 py-3 text-sm text-zinc-400 shadow-inner">
                        <span className="flex items-center gap-2 font-mono tracking-widest text-orange-500/60 font-semibold select-none">
                          <Lock className="h-4 w-4 shrink-0 text-zinc-600 animate-pulse" />
                          ••••••••••••••••
                        </span>
                        <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest bg-zinc-900 px-2 py-1 rounded">
                          Securely Saved
                        </span>
                      </div>
                    ) : (
                      /* Active Input Field (either not sensitive, or editing active) */
                      <div className="relative flex items-center">
                        <input
                          type={setting.sensitive ? "password" : "text"}
                          disabled={savingKey === setting.key}
                          className="w-full rounded-2xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white focus:border-orange-500 focus:outline-none transition-colors"
                          value={isEditing ? (tempValues[setting.key] ?? "") : displayVal}
                          placeholder={
                            setting.sensitive 
                              ? "Enter new credentials to rotate..." 
                              : "Value string"
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (isEditing) {
                              setTempValues(prev => ({ ...prev, [setting.key]: val }));
                            } else {
                              setSettings(prev => prev.map(item => item.key === setting.key ? { ...item, value: val } : item));
                            }
                          }}
                        />
                        {setting.sensitive && (
                          <div className="absolute right-3 text-zinc-600">
                            <Unlock className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Save/Edit toggles */}
                  <div className="flex gap-2">
                    {setting.sensitive && setting.has_value && !isEditing ? (
                      /* Button to enter edit mode */
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKeys(prev => ({ ...prev, [setting.key]: true }));
                          setTempValues(prev => ({ ...prev, [setting.key]: "" }));
                        }}
                        className="rounded-2xl border border-orange-500/40 hover:bg-orange-500/10 px-5 py-3 text-sm font-bold text-orange-400 transition-all text-center shrink-0"
                      >
                        Rotate Secret
                      </button>
                    ) : (
                      /* Save / Cancel buttons in input mode */
                      <>
                        {isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingKeys(prev => ({ ...prev, [setting.key]: false }));
                              setTempValues(prev => ({ ...prev, [setting.key]: "" }));
                            }}
                            className="rounded-2xl border border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 px-4 py-3 text-sm text-zinc-400 transition-all font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={savingKey === setting.key}
                          onClick={() => {
                            const val = isEditing ? (tempValues[setting.key] ?? "") : displayVal;
                            saveSetting(setting.key, val);
                          }}
                          className="rounded-2xl bg-orange-500 hover:bg-orange-600 px-5 py-3 text-sm font-bold text-white transition-all text-center shrink-0 disabled:opacity-50"
                        >
                          {savingKey === setting.key ? "Saving..." : "Save"}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Recommended Keys help footer box */}
      <div className="mt-8 rounded-3xl border border-orange-500/10 bg-orange-500/5 p-6 text-sm text-orange-300/80 backdrop-blur">
        <h4 className="font-bold flex items-center gap-1.5 text-orange-400">
          <ShieldCheck className="h-5 w-5" />
          Pro-Tip: Database-first Fallback mechanism
        </h4>
        <p className="mt-2 text-xs text-zinc-400 leading-relaxed">
          Values entered here are saved into your secure PostgreSQL/MySQL database table. Your backend automatically reads them 
          with the highest priority. If a key is missing or cleared here, it falls back instantly to the backend&apos;s server 
          configuration (<code className="text-orange-400/80 font-mono">.env</code> keys). Sensitive fields remain hidden and fully masked at all times.
        </p>
      </div>
    </main>
  );
}
