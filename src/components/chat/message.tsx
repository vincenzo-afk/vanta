"use client";

import { memo, useState } from "react";
import Image from "next/image";
import { AlertTriangle, Brain, ChevronDown, Download, FileText, Globe, Pencil, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/lib/useChatHistoryStore";
import type { PendingMessage } from "@/hooks/use-chat";
import { CopyButton, Markdown } from "./markdown";

function Reasoning({ text, live }: { text: string; live: boolean }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="mb-3">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-neutral-300 hover:bg-white/10"
                aria-expanded={open}
            >
                <Brain className={cn("h-3.5 w-3.5 text-violet-300", live && "animate-pulse")} />
                {live ? "Thinking…" : "Show reasoning"}
                <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
            </button>
            {open && (
                <div className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border-l-2 border-violet-400/40 bg-white/[0.03] px-4 py-3 text-sm leading-relaxed text-neutral-400">
                    {text}
                </div>
            )}
        </div>
    );
}

function Sources({ sources }: { sources: NonNullable<ChatMessage["sources"]> }) {
    if (!sources.length) return null;
    return (
        <div className="mt-4 flex flex-wrap gap-2">
            {sources.slice(0, 6).map((source, i) => {
                let host = source.url;
                try { host = new URL(source.url).hostname.replace(/^www\./, ""); } catch { /* keep raw */ }
                return (
                    <a
                        key={source.url}
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={source.title}
                        className="inline-flex max-w-[220px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-neutral-300 hover:bg-white/10"
                    >
                        <span className="text-neutral-500">{i + 1}</span>
                        <Globe className="h-3 w-3 shrink-0 text-neutral-500" />
                        <span className="truncate">{host}</span>
                    </a>
                );
            })}
        </div>
    );
}

interface MessageProps {
    message: ChatMessage | PendingMessage;
    isLast: boolean;
    isStreaming?: boolean;
    busy: boolean;
    onRegenerate: () => void;
    onEdit: (id: string, text: string) => void;
}

export const Message = memo(function Message({ message, isLast, isStreaming, busy, onRegenerate, onEdit }: MessageProps) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(message.content);

    if (message.role === "user") {
        return (
            <div className="group flex flex-col items-end gap-2">
                {message.attachments?.length ? (
                    <div className="flex flex-wrap justify-end gap-2">
                        {message.attachments.map((a, i) => a.preview ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img key={i} src={a.preview} alt={a.name} className="h-32 max-w-[240px] rounded-xl border border-white/10 object-cover" />
                        ) : (
                            <div key={i} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-neutral-300">
                                <FileText className="h-4 w-4 text-violet-300" />
                                <span className="max-w-[180px] truncate">{a.name}</span>
                            </div>
                        ))}
                    </div>
                ) : null}
                {editing ? (
                    <div className="w-full max-w-[85%] rounded-2xl border border-white/15 bg-neutral-800 p-3">
                        <textarea
                            value={draft}
                            onChange={e => setDraft(e.target.value)}
                            autoFocus
                            rows={Math.min(10, draft.split("\n").length + 1)}
                            className="w-full resize-none bg-transparent text-[15px] text-white outline-none"
                            onKeyDown={e => {
                                if (e.key === "Escape") setEditing(false);
                                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); setEditing(false); onEdit(message.id, draft); }
                            }}
                        />
                        <div className="mt-2 flex justify-end gap-2">
                            <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-1.5 text-sm text-neutral-300 hover:bg-white/10">Cancel</button>
                            <button type="button" onClick={() => { setEditing(false); onEdit(message.id, draft); }} disabled={!draft.trim()} className="rounded-lg bg-white px-3 py-1.5 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-40">Send</button>
                        </div>
                    </div>
                ) : message.content ? (
                    <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-3xl bg-neutral-800 px-4 py-2.5 text-[15px] leading-relaxed text-neutral-100">
                        {message.content}
                    </div>
                ) : null}
                {!editing && (
                    <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        {message.modes?.search && <span className="text-[11px] text-neutral-500">web search</span>}
                        {message.modes?.think && <span className="text-[11px] text-neutral-500">· think</span>}
                        {message.modes?.image && <span className="text-[11px] text-neutral-500">image</span>}
                        <CopyButton text={message.content} label="" />
                        {!busy && message.content && (
                            <button type="button" onClick={() => { setDraft(message.content); setEditing(true); }} className="rounded-md p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label="Edit message" title="Edit">
                                <Pencil className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>
                )}
            </div>
        );
    }

    const pending = message as PendingMessage;
    const showStatus = isStreaming && !message.content && pending.status;

    return (
        <div className="group flex gap-3 sm:gap-4">
            <div className="mt-0.5 hidden h-8 w-8 shrink-0 overflow-hidden rounded-full ring-1 ring-white/10 sm:block">
                <Image src="/logo.jpg" alt="" width={32} height={32} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
                {message.reasoning && <Reasoning text={message.reasoning} live={Boolean(isStreaming && !message.content)} />}

                {showStatus ? (
                    <div className="flex items-center gap-2 py-1 text-sm text-neutral-400">
                        <span className="flex gap-1">
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-300 [animation-delay:-0.3s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-300 [animation-delay:-0.15s]" />
                            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-300" />
                        </span>
                        {pending.status}
                    </div>
                ) : message.error ? (
                    <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{message.content}</span>
                    </div>
                ) : (
                    <div className={cn(isStreaming && "streaming-cursor")}>
                        <Markdown content={message.content} />
                    </div>
                )}

                {message.imageUrl && (
                    <div className="mt-3 w-fit overflow-hidden rounded-2xl border border-white/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={message.imageUrl} alt={message.content} className="max-h-[512px] w-auto" />
                    </div>
                )}

                {message.sources && <Sources sources={message.sources} />}

                {!isStreaming && (
                    <div className="mt-2 flex items-center gap-1 text-neutral-500 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                        {!message.error && <CopyButton text={message.content} label="" />}
                        {message.imageUrl && (
                            <a href={message.imageUrl} download="vanta-image.jpg" className="rounded-md p-1.5 hover:bg-white/10 hover:text-white" aria-label="Download image" title="Download">
                                <Download className="h-3.5 w-3.5" />
                            </a>
                        )}
                        {isLast && !busy && (
                            <button type="button" onClick={onRegenerate} className="rounded-md p-1.5 hover:bg-white/10 hover:text-white" aria-label="Regenerate response" title={message.error ? "Try again" : "Regenerate"}>
                                <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                        )}
                        {message.modelName && <span className="ml-1 text-[11px]">{message.modelName}</span>}
                    </div>
                )}
            </div>
        </div>
    );
});
