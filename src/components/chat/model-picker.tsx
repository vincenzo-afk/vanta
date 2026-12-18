"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Brain, Check, ChevronDown, Eye, FileText, Loader2, RefreshCw, Search, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { AUTO_MODEL_ID, useModelStore } from "@/lib/useModelStore";

export function ModelPicker() {
    const { models, selectedModel, setSelectedModel, fetchModels, loading, loaded, error, configured } = useModelStore();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const rootRef = useRef<HTMLDivElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    useEffect(() => { if (!loaded) void fetchModels(); }, [loaded, fetchModels]);

    useEffect(() => {
        if (!open) return;
        searchRef.current?.focus();
        const onDown = (e: MouseEvent) => { if (!rootRef.current?.contains(e.target as Node)) setOpen(false); };
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", onDown);
        document.addEventListener("keydown", onKey);
        return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
    }, [open]);

    const selected = models.find(m => m.id === selectedModel);
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? models.filter(m => `${m.name} ${m.id} ${m.providerName}`.toLowerCase().includes(q)) : models;
    }, [models, query]);

    return (
        <div ref={rootRef} className="relative">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[15px] font-medium text-neutral-200 hover:bg-white/5"
                aria-haspopup="listbox"
                aria-expanded={open}
            >
                <span className="max-w-[180px] truncate sm:max-w-[260px]">{selected?.id === AUTO_MODEL_ID || !selected ? "Vanta · Auto" : selected.name}</span>
                <ChevronDown className={cn("h-4 w-4 text-neutral-500 transition-transform", open && "rotate-180")} />
            </button>

            {open && (
                <div className="absolute left-0 top-full z-50 mt-2 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-neutral-900 shadow-2xl shadow-black/50">
                    <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
                        <Search className="h-4 w-4 text-neutral-500" />
                        <input
                            ref={searchRef}
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Search free models…"
                            className="flex-1 bg-transparent py-1 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                        />
                        <button type="button" onClick={() => void fetchModels()} disabled={loading} className="rounded-md p-1 text-neutral-500 hover:bg-white/10 hover:text-white" aria-label="Refresh models" title="Refresh">
                            <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                        </button>
                    </div>

                    <div role="listbox" className="max-h-[min(420px,60vh)] overflow-y-auto p-1.5">
                        {loading && models.length === 0 ? (
                            <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-neutral-500" /></div>
                        ) : error ? (
                            <p className="px-3 py-6 text-center text-sm text-red-300">{error}</p>
                        ) : (
                            <>
                                {filtered.map(model => (
                                    <button
                                        key={model.id}
                                        role="option"
                                        aria-selected={model.id === selectedModel}
                                        type="button"
                                        onClick={() => { setSelectedModel(model.id); setOpen(false); setQuery(""); }}
                                        className={cn("flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/5", model.id === selectedModel && "bg-white/[0.06]")}
                                    >
                                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/5">
                                            {model.id === AUTO_MODEL_ID ? <Sparkles className="h-4 w-4 text-violet-300" /> : <Brain className="h-4 w-4 text-neutral-400" />}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="truncate text-sm font-medium text-white">{model.name}</span>
                                                {model.vision && <Eye className="h-3 w-3 shrink-0 text-sky-300" aria-label="Understands images" />}
                                                {model.files && <FileText className="h-3 w-3 shrink-0 text-emerald-300" aria-label="Reads PDFs" />}
                                                {model.reasoning && model.id !== AUTO_MODEL_ID && <Brain className="h-3 w-3 shrink-0 text-violet-300" aria-label="Reasoning" />}
                                            </div>
                                            <p className="truncate text-xs text-neutral-500">
                                                {model.id === AUTO_MODEL_ID ? model.description : `${model.providerName}${model.contextLength ? ` · ${Math.round(model.contextLength / 1000)}K context` : ""}`}
                                            </p>
                                        </div>
                                        {model.id === selectedModel && <Check className="mt-1 h-4 w-4 shrink-0 text-violet-300" />}
                                    </button>
                                ))}
                                {filtered.length === 0 && <p className="px-3 py-6 text-center text-sm text-neutral-500">No models match “{query}”.</p>}
                                {loaded && !configured && (
                                    <p className="px-3 py-3 text-xs leading-relaxed text-amber-300">
                                        No free model provider is configured. Add <code>OPENROUTER_API_KEY</code> and/or <code>GOOGLE_AI_API_KEY</code> to <code>.env.local</code> and restart.
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                    <div className="border-t border-white/10 px-3 py-2 text-[11px] text-neutral-500">
                        Free models only · {Math.max(0, models.length - 1)} available
                    </div>
                </div>
            )}
        </div>
    );
}
