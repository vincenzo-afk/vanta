"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    X,
    Download,
    ExternalLink,
    Copy,
    Check,
    ZoomIn,
    ZoomOut,
    RotateCw,
    Maximize2,
    Share2,
    Clock,
    Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";

interface MediaPreviewProps {
    src: string;
    type: "image" | "video";
    prompt?: string;
    timestamp?: Date;
    onClose?: () => void;
    isOpen: boolean;
}

export function MediaPreview({ src, type, prompt, timestamp, onClose, isOpen }: MediaPreviewProps) {
    const [zoom, setZoom] = React.useState(1);
    const [rotation, setRotation] = React.useState(0);
    const [copied, setCopied] = React.useState(false);

    const handleDownload = async () => {
        try {
            const response = await fetch(src);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `vanta-${type}-${Date.now()}.${type === "image" ? "png" : "mp4"}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            console.error("Download failed:", error);
            // Fallback: open in new tab
            window.open(src, "_blank");
        }
    };

    const handleCopyLink = async () => {
        try {
            await navigator.clipboard.writeText(src);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            console.error("Copy failed:", error);
        }
    };

    const handleShare = async () => {
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `AI Generated ${type === "image" ? "Image" : "Video"}`,
                    text: prompt || `Check out this AI-generated ${type}!`,
                    url: src,
                });
            } catch (error) {
                // User cancelled or error
            }
        } else {
            handleCopyLink();
        }
    };

    const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
    const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.5));
    const handleRotate = () => setRotation((r) => (r + 90) % 360);
    const handleReset = () => { setZoom(1); setRotation(0); };

    // Handle escape key
    React.useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && isOpen) {
                onClose?.();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [isOpen, onClose]);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[200] flex items-center justify-center bg-black/90 backdrop-blur-md"
                    onClick={onClose}
                >
                    {/* Top Bar */}
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute top-0 left-0 right-0 p-4 flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                                <Sparkles className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h3 className="text-white font-semibold">AI Generated {type === "image" ? "Image" : "Video"}</h3>
                                {timestamp && (
                                    <p className="text-white/50 text-xs flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {timestamp.toLocaleString()}
                                    </p>
                                )}
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                        >
                            <X className="w-6 h-6 text-white" />
                        </button>
                    </motion.div>

                    {/* Main Content */}
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.9, opacity: 0 }}
                        className="relative max-w-[90vw] max-h-[80vh] flex items-center justify-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {type === "image" ? (
                            <img
                                src={src}
                                alt="AI Generated"
                                className="max-w-full max-h-[80vh] rounded-lg shadow-2xl object-contain transition-transform duration-300"
                                style={{
                                    transform: `scale(${zoom}) rotate(${rotation}deg)`,
                                }}
                            />
                        ) : (
                            <video
                                src={src}
                                controls
                                autoPlay
                                loop
                                className="max-w-full max-h-[80vh] rounded-lg shadow-2xl"
                                style={{
                                    transform: `scale(${zoom})`,
                                }}
                            />
                        )}
                    </motion.div>

                    {/* Bottom Controls */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Prompt Display */}
                        {prompt && (
                            <div className="max-w-2xl mx-auto mb-4 px-4 py-2 rounded-lg bg-white/5 border border-white/10">
                                <p className="text-sm text-white/70 text-center">
                                    <span className="text-purple-400">Prompt:</span> {prompt}
                                </p>
                            </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex items-center justify-center gap-3 flex-wrap">
                            {/* Zoom Controls - Only for images */}
                            {type === "image" && (
                                <>
                                    <button
                                        onClick={handleZoomOut}
                                        disabled={zoom <= 0.5}
                                        className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-all"
                                        title="Zoom Out"
                                    >
                                        <ZoomOut className="w-5 h-5 text-white" />
                                    </button>
                                    <span className="text-white/60 text-sm min-w-[60px] text-center">
                                        {Math.round(zoom * 100)}%
                                    </span>
                                    <button
                                        onClick={handleZoomIn}
                                        disabled={zoom >= 3}
                                        className="p-3 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 transition-all"
                                        title="Zoom In"
                                    >
                                        <ZoomIn className="w-5 h-5 text-white" />
                                    </button>
                                    <button
                                        onClick={handleRotate}
                                        className="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all"
                                        title="Rotate"
                                    >
                                        <RotateCw className="w-5 h-5 text-white" />
                                    </button>
                                    <button
                                        onClick={handleReset}
                                        className="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all"
                                        title="Reset View"
                                    >
                                        <Maximize2 className="w-5 h-5 text-white" />
                                    </button>
                                    <div className="w-px h-8 bg-white/20 mx-2" />
                                </>
                            )}

                            {/* Common Actions */}
                            <button
                                onClick={handleDownload}
                                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white font-medium transition-all shadow-lg shadow-purple-500/20"
                            >
                                <Download className="w-5 h-5" />
                                Download
                            </button>
                            <button
                                onClick={handleCopyLink}
                                className="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all"
                                title="Copy Link"
                            >
                                {copied ? (
                                    <Check className="w-5 h-5 text-green-400" />
                                ) : (
                                    <Copy className="w-5 h-5 text-white" />
                                )}
                            </button>
                            <button
                                onClick={handleShare}
                                className="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all"
                                title="Share"
                            >
                                <Share2 className="w-5 h-5 text-white" />
                            </button>
                            <button
                                onClick={() => window.open(src, "_blank")}
                                className="p-3 rounded-xl bg-white/10 hover:bg-white/20 transition-all"
                                title="Open in New Tab"
                            >
                                <ExternalLink className="w-5 h-5 text-white" />
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

// Generated Media Card with preview functionality
interface GeneratedMediaCardProps {
    src: string;
    type: "image" | "video";
    prompt?: string;
    isGenerating?: boolean;
    className?: string;
}

export function GeneratedMediaCard({ src, type, prompt, isGenerating, className }: GeneratedMediaCardProps) {
    const [showPreview, setShowPreview] = React.useState(false);
    const [copied, setCopied] = React.useState(false);
    const timestamp = React.useRef(new Date());

    const handleQuickDownload = async (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            const response = await fetch(src);
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `vanta-${type}-${Date.now()}.${type === "image" ? "png" : "mp4"}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            window.open(src, "_blank");
        }
    };

    const handleCopyLink = async (e: React.MouseEvent) => {
        e.stopPropagation();
        await navigator.clipboard.writeText(src);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (isGenerating) {
        return (
            <div className={cn(
                "relative aspect-video w-full rounded-xl overflow-hidden",
                "bg-gradient-to-br from-purple-500/20 via-blue-500/10 to-green-500/20",
                "border border-white/10 shadow-lg",
                className
            )}>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
                    {/* Animated Orb */}
                    <div className="relative">
                        <motion.div
                            className="w-16 h-16 rounded-full bg-gradient-to-r from-purple-500 to-blue-500"
                            animate={{
                                scale: [1, 1.2, 1],
                                opacity: [0.5, 1, 0.5],
                            }}
                            transition={{
                                duration: 2,
                                repeat: Infinity,
                                ease: "easeInOut",
                            }}
                        />
                        <motion.div
                            className="absolute inset-0 rounded-full border-4 border-transparent border-t-purple-500"
                            animate={{ rotate: 360 }}
                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        />
                    </div>
                    <div className="text-center">
                        <p className="text-white font-medium">
                            {type === "video" ? "Generating Video..." : "Generating Image..."}
                        </p>
                        <p className="text-white/50 text-sm mt-1">
                            {type === "video" ? "This may take 1-2 minutes" : "Almost there..."}
                        </p>
                    </div>
                </div>
                {/* Shimmer effect */}
                <motion.div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent"
                    animate={{ x: ["-100%", "100%"] }}
                    transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                />
            </div>
        );
    }

    return (
        <>
            <div
                className={cn(
                    "relative group aspect-video w-full rounded-xl overflow-hidden cursor-pointer",
                    "border border-white/10 shadow-lg transition-all duration-300",
                    "hover:border-purple-500/50 hover:shadow-purple-500/20 hover:shadow-xl",
                    className
                )}
                onClick={() => setShowPreview(true)}
            >
                {/* Media */}
                {type === "image" ? (
                    <img
                        src={src}
                        alt="AI Generated"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                ) : (
                    <video
                        src={src}
                        className="w-full h-full object-cover"
                        muted
                        loop
                        playsInline
                        onMouseEnter={(e) => e.currentTarget.play()}
                        onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }}
                    />
                )}

                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    {/* Quick Actions */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleQuickDownload}
                                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all"
                                title="Download"
                            >
                                <Download className="w-4 h-4 text-white" />
                            </button>
                            <button
                                onClick={handleCopyLink}
                                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all"
                                title="Copy Link"
                            >
                                {copied ? (
                                    <Check className="w-4 h-4 text-green-400" />
                                ) : (
                                    <Copy className="w-4 h-4 text-white" />
                                )}
                            </button>
                            <button
                                onClick={(e) => { e.stopPropagation(); window.open(src, "_blank"); }}
                                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm transition-all"
                                title="Open in New Tab"
                            >
                                <ExternalLink className="w-4 h-4 text-white" />
                            </button>
                        </div>
                        <span className="text-xs text-white/60 px-2 py-1 rounded bg-black/40 backdrop-blur-sm">
                            Click to preview
                        </span>
                    </div>
                </div>

                {/* Type Badge */}
                <div className="absolute top-3 left-3">
                    <span className={cn(
                        "text-xs font-medium px-2 py-1 rounded-full backdrop-blur-sm",
                        type === "video"
                            ? "bg-pink-500/20 text-pink-300 border border-pink-500/30"
                            : "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                    )}>
                        {type === "video" ? "🎬 Video" : "🎨 Image"}
                    </span>
                </div>

                {/* AI Badge */}
                <div className="absolute top-3 right-3">
                    <span className="flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full bg-gradient-to-r from-purple-500/30 to-blue-500/30 text-white border border-white/10 backdrop-blur-sm">
                        <Sparkles className="w-3 h-3" />
                        AI Generated
                    </span>
                </div>
            </div>

            {/* Full Preview Modal */}
            <MediaPreview
                src={src}
                type={type}
                prompt={prompt}
                timestamp={timestamp.current}
                isOpen={showPreview}
                onClose={() => setShowPreview(false)}
            />
        </>
    );
}
