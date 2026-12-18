"use client";

import { useEffect, useState } from "react";
import { Brain, Database, Download, Plus, Trash2, UserCog, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useChatHistoryStore, type ResponseStyle } from "@/lib/useChatHistoryStore";
import { useVectorStore } from "@/lib/useVectorStore";
import { useImageGalleryStore } from "@/lib/useImageGalleryStore";

type Tab = "personalization" | "memory" | "data";
const STYLES: ResponseStyle[] = ["Default", "Concise", "Detailed", "Friendly", "Professional"];

function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description: string }) {
    return (
        <label className="flex cursor-pointer items-start justify-between gap-6 py-3">
            <div>
                <p className="text-sm font-medium text-white">{label}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-neutral-400">{description}</p>
            </div>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors", checked ? "bg-violet-500" : "bg-neutral-700")}
            >
                <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
            </button>
        </label>
    );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="space-y-1.5">
            <label className="text-sm font-medium text-white">{label}</label>
            {hint && <p className="text-xs text-neutral-400">{hint}</p>}
            {children}
        </div>
    );
}

const inputClass = "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-violet-400/50 focus:outline-none";

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const [tab, setTab] = useState<Tab>("personalization");
    const [newMemory, setNewMemory] = useState("");
    const { settings, updateSettings, memories, addMemory, removeMemory, clearMemories, sessions, clearAllSessions } = useChatHistoryStore();

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    const exportChats = () => {
        const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), sessions, memories }, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `vanta-chats-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
        { id: "personalization", label: "Personalization", icon: UserCog },
        { id: "memory", label: "Memory", icon: Brain },
        { id: "data", label: "Data", icon: Database },
    ];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Settings">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
            <div className="relative flex h-full w-full flex-col overflow-hidden bg-neutral-900 shadow-2xl sm:h-[min(640px,90vh)] sm:max-w-3xl sm:rounded-2xl sm:border sm:border-white/10">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <h2 className="text-lg font-semibold text-white">Settings</h2>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label="Close settings">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
                    <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 p-2 sm:w-52 sm:flex-col sm:border-b-0 sm:border-r">
                        {tabs.map(t => (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => setTab(t.id)}
                                className={cn("flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm", tab === t.id ? "bg-white/10 text-white" : "text-neutral-400 hover:bg-white/5 hover:text-white")}
                            >
                                <t.icon className="h-4 w-4" />{t.label}
                            </button>
                        ))}
                    </div>

                    <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
                        {tab === "personalization" && (
                            <div className="space-y-5">
                                <Field label="What should Vanta call you?">
                                    <input value={settings.nickname} onChange={e => updateSettings({ nickname: e.target.value })} placeholder="Your name or nickname" maxLength={80} className={inputClass} />
                                </Field>
                                <Field label="Response style">
                                    <div className="flex flex-wrap gap-2">
                                        {STYLES.map(style => (
                                            <button
                                                key={style}
                                                type="button"
                                                onClick={() => updateSettings({ baseStyle: style })}
                                                className={cn("rounded-full border px-3.5 py-1.5 text-sm", settings.baseStyle === style ? "border-violet-400/50 bg-violet-500/20 text-violet-100" : "border-white/10 text-neutral-300 hover:bg-white/5")}
                                            >
                                                {style}
                                            </button>
                                        ))}
                                    </div>
                                </Field>
                                <Field label="About you" hint="Your job, interests or anything that helps Vanta give better answers.">
                                    <textarea value={settings.moreAboutYou} onChange={e => updateSettings({ moreAboutYou: e.target.value })} rows={3} maxLength={2000} placeholder="e.g. I'm a student learning web development." className={cn(inputClass, "resize-none")} />
                                </Field>
                                <Field label="Custom instructions" hint="How Vanta should respond. Applied to every chat.">
                                    <textarea value={settings.customInstructions} onChange={e => updateSettings({ customInstructions: e.target.value })} rows={4} maxLength={4000} placeholder="e.g. Always answer in simple English and include an example." className={cn(inputClass, "resize-none")} />
                                </Field>
                            </div>
                        )}

                        {tab === "memory" && (
                            <div className="space-y-4">
                                <div className="divide-y divide-white/5">
                                    <Toggle
                                        checked={settings.memoryEnabled}
                                        onChange={v => updateSettings({ memoryEnabled: v })}
                                        label="Saved memories"
                                        description="Vanta remembers facts you share (e.g. “remember that I'm vegetarian” or “my name is Sam”) and uses them in every chat. Say “forget that …” to remove one."
                                    />
                                    <Toggle
                                        checked={settings.historyEnabled}
                                        onChange={v => updateSettings({ historyEnabled: v })}
                                        label="Reference past chats"
                                        description="Lets Vanta pull in relevant parts of your earlier conversations."
                                    />
                                </div>

                                <form
                                    className="flex gap-2"
                                    onSubmit={e => { e.preventDefault(); if (addMemory(newMemory, "manual")) setNewMemory(""); }}
                                >
                                    <input value={newMemory} onChange={e => setNewMemory(e.target.value)} placeholder="Add a memory manually…" maxLength={500} className={inputClass} />
                                    <button type="submit" disabled={!newMemory.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-40">
                                        <Plus className="h-4 w-4" />Add
                                    </button>
                                </form>

                                <div className="flex items-center justify-between">
                                    <p className="text-sm font-medium text-white">{memories.length} saved {memories.length === 1 ? "memory" : "memories"}</p>
                                    {memories.length > 0 && (
                                        <button type="button" onClick={() => confirm("Delete all saved memories?") && clearMemories()} className="text-xs text-red-300 hover:underline">
                                            Delete all
                                        </button>
                                    )}
                                </div>
                                <ul className="space-y-2">
                                    {memories.map(memory => (
                                        <li key={memory.id} className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
                                            <p className="flex-1 text-sm text-neutral-200">{memory.content}</p>
                                            <span className="shrink-0 text-[10px] uppercase tracking-wide text-neutral-500">{memory.source === "auto" ? "learned" : memory.source}</span>
                                            <button type="button" onClick={() => removeMemory(memory.id)} className="shrink-0 rounded-md p-1 text-neutral-500 hover:bg-red-500/10 hover:text-red-300" aria-label={`Delete memory: ${memory.content}`}>
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </li>
                                    ))}
                                    {memories.length === 0 && <li className="rounded-xl border border-dashed border-white/10 px-3 py-6 text-center text-sm text-neutral-500">Nothing saved yet.</li>}
                                </ul>
                            </div>
                        )}

                        {tab === "data" && (
                            <div className="space-y-3">
                                <p className="text-sm leading-relaxed text-neutral-400">
                                    Your chats, memories and settings are stored only in this browser. Messages are sent to the free model provider you chat with.
                                </p>
                                <button type="button" onClick={exportChats} className="flex w-full items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-left text-sm text-white hover:bg-white/5">
                                    <span><span className="font-medium">Export chats</span><br /><span className="text-xs text-neutral-400">Download all {sessions.length} chats and memories as JSON</span></span>
                                    <Download className="h-4 w-4 text-neutral-400" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!confirm("Delete all chats? This can't be undone.")) return;
                                        clearAllSessions();
                                        useVectorStore.getState().removeSourcePrefix("chat", "");
                                    }}
                                    className="flex w-full items-center justify-between rounded-xl border border-red-500/20 px-4 py-3 text-left text-sm text-red-300 hover:bg-red-500/10"
                                >
                                    <span><span className="font-medium">Delete all chats</span><br /><span className="text-xs text-red-300/70">Removes every conversation from this browser</span></span>
                                    <Trash2 className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!confirm("Delete uploaded-file index and generated images?")) return;
                                        useVectorStore.getState().removeSourcePrefix("document", "");
                                        useImageGalleryStore.getState().clearAllImages();
                                    }}
                                    className="flex w-full items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-left text-sm text-white hover:bg-white/5"
                                >
                                    <span><span className="font-medium">Clear files and images</span><br /><span className="text-xs text-neutral-400">Forget uploaded documents and delete generated images</span></span>
                                    <Trash2 className="h-4 w-4 text-neutral-400" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
