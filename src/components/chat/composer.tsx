"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ArrowUp, Brain, FileText, Globe, ImagePlus, Paperclip, Square, Wand2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { attachmentAcceptAttribute, isSupportedAttachment, MAX_ATTACHMENT_BYTES } from "@/lib/attachment-utils";
import type { SendModes } from "@/hooks/use-chat";

interface ComposerProps {
    busy: boolean;
    imageAvailable: boolean;
    onSend: (text: string, files: File[], modes: SendModes) => void;
    onStop: () => void;
}

export interface ComposerHandle {
    setText: (text: string) => void;
    focus: () => void;
}

const MAX_FILES = 4;

function Toggle({ active, onClick, icon: Icon, label, disabled }: { active: boolean; onClick: () => void; icon: React.ElementType; label: string; disabled?: boolean }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            aria-pressed={active}
            className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                active ? "border-violet-400/40 bg-violet-500/20 text-violet-200" : "border-white/10 text-neutral-400 hover:bg-white/5 hover:text-neutral-200",
            )}
        >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{label}</span>
        </button>
    );
}

export const Composer = forwardRef<ComposerHandle, ComposerProps>(function Composer({ busy, imageAvailable, onSend, onStop }, ref) {
    const [text, setText] = useState("");
    const [files, setFiles] = useState<File[]>([]);
    const [modes, setModes] = useState<SendModes>({});
    const [notice, setNotice] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
        setText: (value: string) => { setText(value); requestAnimationFrame(() => textareaRef.current?.focus()); },
        focus: () => textareaRef.current?.focus(),
    }));

    // Auto-grow the textarea.
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
    }, [text]);

    // Object URLs for image chips.
    const previews = useMemo(() => files.map(f => (f.type.startsWith("image/") ? URL.createObjectURL(f) : "")), [files]);
    useEffect(() => () => previews.forEach(u => u && URL.revokeObjectURL(u)), [previews]);

    useEffect(() => {
        if (!notice) return;
        const t = setTimeout(() => setNotice(null), 4000);
        return () => clearTimeout(t);
    }, [notice]);

    const addFiles = useCallback((incoming: File[]) => {
        const accepted: File[] = [];
        for (const file of incoming) {
            if (!isSupportedAttachment(file)) { setNotice(`“${file.name}” isn't a supported file type.`); continue; }
            if (file.size > MAX_ATTACHMENT_BYTES) { setNotice(`“${file.name}” is larger than 8 MB.`); continue; }
            accepted.push(file);
        }
        setFiles(prev => {
            const next = [...prev, ...accepted];
            if (next.length > MAX_FILES) setNotice(`You can attach up to ${MAX_FILES} files.`);
            return next.slice(0, MAX_FILES);
        });
        if (accepted.length) setModes(m => ({ ...m, image: false }));
    }, []);

    const canSend = !busy && (text.trim().length > 0 || (files.length > 0 && !modes.image));

    const submit = () => {
        if (!canSend) return;
        onSend(text, files, modes);
        setText("");
        setFiles([]);
        // Image mode is a one-shot action; search/think stay on until turned off.
        setModes(m => ({ ...m, image: false }));
    };

    return (
        <div
            className={cn(
                "relative rounded-3xl border bg-neutral-900/90 shadow-xl shadow-black/30 backdrop-blur transition-colors",
                dragging ? "border-violet-400/60" : "border-white/10 focus-within:border-white/20",
            )}
            onDragOver={e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragging(true); } }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); addFiles(Array.from(e.dataTransfer.files)); }}
        >
            {dragging && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-3xl bg-violet-500/10 text-sm text-violet-200">
                    Drop files to attach
                </div>
            )}

            {files.length > 0 && (
                <div className="flex flex-wrap gap-2 px-4 pt-3">
                    {files.map((file, i) => (
                        <div key={`${file.name}-${i}`} className="group relative flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 py-1.5 pl-1.5 pr-7 text-xs text-neutral-300">
                            {previews[i] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={previews[i]} alt="" className="h-9 w-9 rounded-lg object-cover" />
                            ) : (
                                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/20"><FileText className="h-4 w-4 text-violet-300" /></div>
                            )}
                            <div className="max-w-[140px]">
                                <p className="truncate font-medium">{file.name}</p>
                                <p className="text-neutral-500">{(file.size / 1024).toFixed(0)} KB</p>
                            </div>
                            <button type="button" onClick={() => setFiles(f => f.filter((_, j) => j !== i))} className="absolute right-1 top-1 rounded-full p-1 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label={`Remove ${file.name}`}>
                                <X className="h-3 w-3" />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <textarea
                ref={textareaRef}
                value={text}
                rows={1}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
                }}
                onPaste={e => {
                    const pasted = Array.from(e.clipboardData.files);
                    if (pasted.length) { e.preventDefault(); addFiles(pasted); }
                }}
                placeholder={modes.image ? "Describe the image you want…" : "Message Vanta…"}
                aria-label="Message"
                className="block max-h-60 w-full resize-none bg-transparent px-5 pb-2 pt-4 text-[15px] text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
            />

            <div className="flex items-center gap-1.5 px-3 pb-3">
                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={attachmentAcceptAttribute()}
                    className="hidden"
                    onChange={e => { addFiles(Array.from(e.target.files ?? [])); e.target.value = ""; }}
                />
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={modes.image}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-40"
                    aria-label="Attach files"
                    title="Attach images or documents"
                >
                    <Paperclip className="h-4 w-4" />
                </button>
                <Toggle active={Boolean(modes.search)} onClick={() => setModes(m => ({ ...m, search: !m.search, image: false }))} icon={Globe} label="Search" disabled={modes.image} />
                <Toggle active={Boolean(modes.think)} onClick={() => setModes(m => ({ ...m, think: !m.think, image: false }))} icon={Brain} label="Think" disabled={modes.image} />
                {imageAvailable && (
                    <Toggle
                        active={Boolean(modes.image)}
                        onClick={() => { setModes(m => ({ search: false, think: false, image: !m.image })); setFiles([]); }}
                        icon={modes.image ? Wand2 : ImagePlus}
                        label="Image"
                    />
                )}

                <div className="ml-auto">
                    {busy ? (
                        <button type="button" onClick={onStop} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-black hover:bg-neutral-200" aria-label="Stop generating" title="Stop">
                            <Square className="h-3.5 w-3.5 fill-current" />
                        </button>
                    ) : (
                        <button type="button" onClick={submit} disabled={!canSend} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition-opacity hover:bg-neutral-200 disabled:opacity-30" aria-label="Send message" title="Send (Enter)">
                            <ArrowUp className="h-4 w-4" />
                        </button>
                    )}
                </div>
            </div>

            {notice && <p role="status" className="px-5 pb-3 text-xs text-amber-300">{notice}</p>}
        </div>
    );
});
