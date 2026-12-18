"use client";

import { useEffect } from "react";
import { Download, ImageIcon, Trash2, X } from "lucide-react";
import { useImageGalleryStore } from "@/lib/useImageGalleryStore";

export function GalleryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const { images, removeImage } = useImageGalleryStore();

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);

    if (!open) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Generated images">
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
            <div className="relative flex h-full w-full flex-col overflow-hidden bg-neutral-900 sm:h-[min(680px,90vh)] sm:max-w-4xl sm:rounded-2xl sm:border sm:border-white/10">
                <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                    <h2 className="text-lg font-semibold text-white">Images</h2>
                    <button type="button" onClick={onClose} className="rounded-lg p-2 text-neutral-400 hover:bg-white/10 hover:text-white" aria-label="Close">
                        <X className="h-5 w-5" />
                    </button>
                </div>
                <div className="flex-1 overflow-y-auto p-5">
                    {images.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-neutral-500">
                            <ImageIcon className="h-10 w-10" />
                            <p className="text-sm">No images yet. Turn on <span className="text-neutral-300">Image</span> in the message box and describe what you want.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {images.map(img => (
                                <figure key={img.id} className="group relative overflow-hidden rounded-xl border border-white/10 bg-black">
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img src={img.url} alt={img.prompt} className="aspect-square w-full object-cover" />
                                    <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 text-xs text-neutral-200 opacity-0 transition-opacity group-hover:opacity-100">
                                        <p className="line-clamp-2">{img.prompt}</p>
                                        <div className="mt-2 flex gap-2">
                                            <a href={img.url} download="vanta-image.jpg" className="rounded-md bg-white/10 p-1.5 hover:bg-white/20" aria-label="Download"><Download className="h-3.5 w-3.5" /></a>
                                            <button type="button" onClick={() => removeImage(img.id)} className="rounded-md bg-white/10 p-1.5 hover:bg-red-500/40" aria-label="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                                        </div>
                                    </figcaption>
                                </figure>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
