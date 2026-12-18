"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ImageIcon, Mic, MoreHorizontal, PanelLeftClose, Pencil, Pin, PinOff, Search, Settings, SquarePen, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { groupSessionsByDate, useChatHistoryStore, type ChatSession } from "@/lib/useChatHistoryStore";
import { useVectorStore } from "@/lib/useVectorStore";

interface SidebarProps {
    onNewChat: () => void;
    onSelect: (id: string) => void;
    onOpenSettings: () => void;
    onOpenGallery: () => void;
    onClose: () => void;
    imageCount: number;
}

function SessionRow({ session, active, onSelect }: { session: ChatSession; active: boolean; onSelect: () => void }) {
    const { renameSession, deleteSession, togglePin } = useChatHistoryStore();
    const [menu, setMenu] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [title, setTitle] = useState(session.title);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!menu) return;
        const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false); };
        document.addEventListener("mousedown", close);
        return () => document.removeEventListener("mousedown", close);
    }, [menu]);

    if (renaming) {
        return (
            <input
                autoFocus
                value={title}
                onChange={e => setTitle(e.target.value)}
                onBlur={() => { renameSession(session.id, title); setRenaming(false); }}
                onKeyDown={e => {
                    if (e.key === "Enter") { renameSession(session.id, title); setRenaming(false); }
                    if (e.key === "Escape") { setTitle(session.title); setRenaming(false); }
                }}
                className="w-full rounded-lg border border-violet-400/50 bg-neutral-800 px-2.5 py-1.5 text-sm text-white outline-none"
                aria-label="Chat title"
            />
        );
    }

    return (
        <div ref={ref} className={cn("group relative flex items-center rounded-lg", active ? "bg-white/10" : "hover:bg-white/5")}>
            <button type="button" onClick={onSelect} className={cn("min-w-0 flex-1 truncate px-2.5 py-2 text-left text-sm", active ? "text-white" : "text-neutral-300")} title={session.title}>
                {session.title}
            </button>
            <button
                type="button"
                onClick={() => setMenu(m => !m)}
                className={cn("mr-1 rounded-md p-1 text-neutral-400 hover:text-white", menu || active ? "opacity-100" : "opacity-100 md:opacity-0 md:group-hover:opacity-100")}
                aria-label={`Options for ${session.title}`}
                aria-expanded={menu}
            >
                <MoreHorizontal className="h-4 w-4" />
            </button>
            {menu && (
                <div className="absolute right-0 top-full z-50 mt-1 w-40 overflow-hidden rounded-xl border border-white/10 bg-neutral-800 p-1 shadow-xl">
                    <button type="button" onClick={() => { togglePin(session.id); setMenu(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-neutral-200 hover:bg-white/10">
                        {session.pinned ? <PinOff className="h-4 w-4" /> : <Pin className="h-4 w-4" />}{session.pinned ? "Unpin" : "Pin"}
                    </button>
                    <button type="button" onClick={() => { setTitle(session.title); setRenaming(true); setMenu(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-neutral-200 hover:bg-white/10">
                        <Pencil className="h-4 w-4" />Rename
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            if (!confirm(`Delete “${session.title}”?`)) return;
                            deleteSession(session.id);
                            useVectorStore.getState().removeSourcePrefix("chat", `${session.id}:`);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-red-300 hover:bg-red-500/10"
                    >
                        <Trash2 className="h-4 w-4" />Delete
                    </button>
                </div>
            )}
        </div>
    );
}

export function SidebarContent({ onNewChat, onSelect, onOpenSettings, onOpenGallery, onClose, imageCount }: SidebarProps) {
    const { sessions, currentSessionId, settings } = useChatHistoryStore();
    const [query, setQuery] = useState("");
    const searchRef = useRef<HTMLInputElement>(null);

    // Ctrl/Cmd+K focuses chat search.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); searchRef.current?.focus(); }
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);

    const groups = useMemo(() => {
        const q = query.trim().toLowerCase();
        const matching = q
            ? sessions.filter(s => s.title.toLowerCase().includes(q) || s.messages.some(m => m.content.toLowerCase().includes(q)))
            : sessions;
        return groupSessionsByDate(matching);
    }, [sessions, query]);

    return (
        <div className="flex h-full flex-col">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
                <div className="flex items-center gap-2.5 px-1">
                    <Image src="/logo.jpg" alt="" width={28} height={28} className="rounded-full" />
                    <span className="text-[15px] font-semibold text-white">Vanta</span>
                </div>
                <button type="button" onClick={onClose} className="rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label="Close sidebar" title="Close sidebar">
                    <PanelLeftClose className="hidden h-[18px] w-[18px] md:block" />
                    <X className="h-5 w-5 md:hidden" />
                </button>
            </div>

            <div className="space-y-0.5 px-3">
                <button type="button" onClick={onNewChat} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-neutral-200 hover:bg-white/5">
                    <SquarePen className="h-4 w-4" />New chat
                </button>
                <Link href="/voice" className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-neutral-200 hover:bg-white/5">
                    <Mic className="h-4 w-4" />Voice mode
                </Link>
                <button type="button" onClick={onOpenGallery} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-neutral-200 hover:bg-white/5">
                    <ImageIcon className="h-4 w-4" />Images
                    {imageCount > 0 && <span className="ml-auto text-xs text-neutral-500">{imageCount}</span>}
                </button>
                <div className="relative pt-2">
                    <Search className="absolute left-2.5 top-1/2 mt-1 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                    <input
                        ref={searchRef}
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder="Search chats"
                        aria-label="Search chats"
                        className="w-full rounded-lg border border-white/10 bg-white/[0.03] py-2 pl-8 pr-12 text-sm text-white placeholder:text-neutral-500 focus:border-white/20 focus:outline-none"
                    />
                    <kbd className="pointer-events-none absolute right-2.5 top-1/2 mt-1 -translate-y-1/2 font-mono text-[10px] text-neutral-600">Ctrl K</kbd>
                </div>
            </div>

            <nav className="mt-3 flex-1 space-y-4 overflow-y-auto px-3 pb-3" aria-label="Chat history">
                {groups.map(group => (
                    <div key={group.title}>
                        <p className="px-2.5 pb-1 text-xs font-medium text-neutral-500">{group.title}</p>
                        <div className="space-y-0.5">
                            {group.sessions.map(session => (
                                <SessionRow key={session.id} session={session} active={session.id === currentSessionId} onSelect={() => onSelect(session.id)} />
                            ))}
                        </div>
                    </div>
                ))}
                {groups.length === 0 && (
                    <p className="px-2.5 text-sm text-neutral-500">{query ? "No chats match your search." : "Your chats will appear here."}</p>
                )}
            </nav>

            <div className="border-t border-white/5 p-3">
                <button type="button" onClick={onOpenSettings} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-sm text-neutral-200 hover:bg-white/5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-sm font-semibold text-white">
                        {(settings.nickname.trim()[0] ?? "V").toUpperCase()}
                    </div>
                    <span className="flex-1 truncate text-left">{settings.nickname.trim() || "Personalize Vanta"}</span>
                    <Settings className="h-4 w-4 text-neutral-500" />
                </button>
            </div>
        </div>
    );
}
