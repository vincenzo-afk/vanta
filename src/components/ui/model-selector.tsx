"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    ChevronDown,
    Check,
    Sparkles,
    Brain,
    Image as ImageIcon,
    Video,
    Search,
    Loader2,
    RefreshCw,
    AlertCircle,
    X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useThinkingStore } from "@/lib/useThinkingStore";

interface ModelSelectorProps {
    className?: string;
    compact?: boolean;
}

// Provider colors
const PROVIDER_COLORS: Record<string, string> = {
    vanta: "from-purple-500 to-blue-500",
    openrouter: "from-green-500 to-emerald-500",
    perplexity: "from-blue-500 to-cyan-500",
    google: "from-yellow-500 to-orange-500",
    grok: "from-gray-700 to-gray-900",
    fal: "from-pink-500 to-rose-500",
    runway: "from-indigo-500 to-purple-500",
    chatz: "from-teal-500 to-green-500",
    deepseek: "from-blue-600 to-blue-800",
    huggingface: "from-yellow-400 to-orange-500",
};

export function ModelSelector({ className, compact = false }: ModelSelectorProps) {
    const {
        selectedModel,
        selectedModelName,
        models,
        modelsLoading,
        rateLimitedModels,
        setModels,
        setSelectedModel,
        setModelsLoading,
    } = useThinkingStore();

    const [isOpen, setIsOpen] = React.useState(false);
    const [filter, setFilter] = React.useState<'all' | 'text' | 'image' | 'video'>('all');
    const [searchQuery, setSearchQuery] = React.useState('');
    const [fetchError, setFetchError] = React.useState<string | null>(null);
    const dropdownRef = React.useRef<HTMLDivElement>(null);
    const buttonRef = React.useRef<HTMLButtonElement>(null);
    const searchInputRef = React.useRef<HTMLInputElement>(null);
    const [dropdownPosition, setDropdownPosition] = React.useState({ top: 0, left: 0, width: 360 });

    // Focus search input when dropdown opens
    React.useEffect(() => {
        if (isOpen && searchInputRef.current) {
            setTimeout(() => searchInputRef.current?.focus(), 100);
        }
    }, [isOpen]);

    // Update dropdown position when opened
    React.useEffect(() => {
        if (isOpen && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const windowHeight = window.innerHeight;
            const windowWidth = window.innerWidth;
            const dropdownHeight = 480; // Max height
            const dropdownWidth = 360;

            // Calculate if dropdown should appear above or below
            const spaceBelow = windowHeight - rect.bottom;
            const spaceAbove = rect.top;

            let top: number;
            if (spaceBelow >= dropdownHeight || spaceBelow >= spaceAbove) {
                // Show below
                top = rect.bottom + 8;
            } else {
                // Show above
                top = rect.top - dropdownHeight - 8;
            }

            // Keep horizontal position on screen
            let left = rect.left;
            if (left + dropdownWidth > windowWidth - 16) {
                left = windowWidth - dropdownWidth - 16;
            }
            if (left < 16) {
                left = 16;
            }

            setDropdownPosition({
                top: Math.max(8, top),
                left,
                width: dropdownWidth
            });
        }
    }, [isOpen]);

    // Close on outside click
    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                dropdownRef.current &&
                !dropdownRef.current.contains(event.target as Node) &&
                buttonRef.current &&
                !buttonRef.current.contains(event.target as Node)
            ) {
                setIsOpen(false);
                setSearchQuery('');
            }
        };

        // Handle scroll - only close if scroll is outside the dropdown
        const handleScroll = (event: Event) => {
            if (!isOpen) return;

            // Don't close if scrolling inside the dropdown
            const target = event.target as Node;
            if (dropdownRef.current && dropdownRef.current.contains(target)) {
                return;
            }

            // Close on outside scroll
            setIsOpen(false);
            setSearchQuery('');
        };

        // Handle resize - close dropdown
        const handleResize = () => {
            if (isOpen) {
                setIsOpen(false);
                setSearchQuery('');
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        window.addEventListener("scroll", handleScroll, true);
        window.addEventListener("resize", handleResize);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            window.removeEventListener("scroll", handleScroll, true);
            window.removeEventListener("resize", handleResize);
        };
    }, [isOpen]);

    const fetchModels = React.useCallback(async () => {
        setModelsLoading(true);
        setFetchError(null);
        try {
            const response = await fetch("/api/models");
            if (response.ok) {
                const data = await response.json();
                setModels(data.models || []);
                console.log(`Loaded ${data.models?.length || 0} models from ${data.counts?.total || 0} total`);
            } else {
                throw new Error(`Failed to fetch: ${response.status}`);
            }
        } catch (error) {
            console.error("Failed to fetch models:", error);
            setFetchError(error instanceof Error ? error.message : "Failed to fetch models");
        } finally {
            setModelsLoading(false);
        }
    }, [setModels, setModelsLoading]);

    // Fetch models on mount.
    React.useEffect(() => {
        fetchModels();
    }, [fetchModels]);

    const selectedModelData = models.find(m => m.id === selectedModel) || {
        id: "vanta-best",
        name: "✨ Vanta Best",
        provider: "vanta",
        providerName: "Vanta",
        type: "text" as const,
    };

    // Sort and filter models
    const sortedModels = [...models].sort((a, b) => {
        if (a.id === 'vanta-best') return -1;
        if (b.id === 'vanta-best') return 1;
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
    });

    // Apply type filter and search
    const filteredModels = sortedModels.filter(m => {
        // Type filter
        if (filter !== 'all' && m.type !== filter) return false;

        // Search filter
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            return (
                m.name.toLowerCase().includes(query) ||
                m.provider.toLowerCase().includes(query) ||
                m.providerName?.toLowerCase().includes(query) ||
                m.description?.toLowerCase().includes(query)
            );
        }

        return true;
    });

    const isRateLimited = (modelId: string) => {
        const limit = rateLimitedModels[modelId];
        return limit && Date.now() < limit.until;
    };

    // Count models by type
    const typeCounts = {
        all: models.length,
        text: models.filter(m => m.type === 'text').length,
        image: models.filter(m => m.type === 'image').length,
        video: models.filter(m => m.type === 'video').length,
    };

    return (
        <div className={cn("relative", className)}>
            {/* Trigger Button */}
            <button
                ref={buttonRef}
                onClick={() => setIsOpen(!isOpen)}
                className={cn(
                    "flex items-center gap-2 rounded-lg transition-all duration-200",
                    compact
                        ? "px-2 py-1 bg-white/5 hover:bg-white/10 border border-white/10"
                        : "px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10",
                    isOpen && "bg-white/10 border-purple-500/50"
                )}
            >
                <div className={cn(
                    "rounded flex items-center justify-center bg-gradient-to-br",
                    compact ? "w-4 h-4" : "w-5 h-5",
                    PROVIDER_COLORS[selectedModelData.provider] || PROVIDER_COLORS.vanta
                )}>
                    {selectedModelData.id === "vanta-best" ? (
                        <Sparkles className={cn(compact ? "w-2.5 h-2.5" : "w-3 h-3", "text-white")} />
                    ) : (
                        <Brain className={cn(compact ? "w-2.5 h-2.5" : "w-3 h-3", "text-white")} />
                    )}
                </div>
                <span className={cn(
                    "font-medium text-white/80 truncate",
                    compact ? "text-xs max-w-[100px]" : "text-sm max-w-[150px]"
                )}>
                    {selectedModelName || selectedModelData.name}
                </span>
                <ChevronDown className={cn(
                    "text-white/50 transition-transform",
                    compact ? "w-3 h-3" : "w-4 h-4",
                    isOpen && "rotate-180"
                )} />
            </button>

            {/* Dropdown Menu - Portal-like behavior with fixed positioning */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={dropdownRef}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className={cn(
                            "fixed z-[9999] overflow-hidden",
                            "bg-neutral-900/95 backdrop-blur-xl", // Glassmorphism
                            "border border-white/10 rounded-xl shadow-2xl",
                            "ring-1 ring-black/50"
                        )}
                        style={{
                            top: dropdownPosition.top,
                            left: dropdownPosition.left,
                            width: dropdownPosition.width,
                            maxHeight: '480px',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.9), 0 0 0 1px rgba(255,255,255,0.1)'
                        }}
                    >
                        {/* Header */}
                        <div className="p-3 border-b border-white/10 bg-white/5">
                            <div className="flex items-center justify-between mb-2">
                                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                                    <Brain className="w-4 h-4 text-purple-400" />
                                    Select Model
                                </h3>
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        fetchModels();
                                    }}
                                    disabled={modelsLoading}
                                    className="p-1 rounded hover:bg-white/10 transition-colors"
                                    title="Refresh models"
                                >
                                    <RefreshCw className={cn(
                                        "w-4 h-4 text-white/50",
                                        modelsLoading && "animate-spin"
                                    )} />
                                </button>
                            </div>

                            {/* Search Input */}
                            <div className="relative mb-2">
                                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Search models..."
                                    className="w-full pl-8 pr-8 py-1.5 text-sm bg-white/5 border border-white/10 rounded-lg text-white placeholder:text-white/30 focus:outline-none focus:border-purple-500/50"
                                />
                                {searchQuery && (
                                    <button
                                        onClick={() => setSearchQuery('')}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-white/10"
                                    >
                                        <X className="w-3 h-3 text-white/40" />
                                    </button>
                                )}
                            </div>

                            {/* Filter Tabs */}
                            <div className="flex gap-1">
                                {(['all', 'text', 'image', 'video'] as const).map(type => (
                                    <button
                                        key={type}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setFilter(type);
                                        }}
                                        className={cn(
                                            "px-2 py-1 text-xs rounded-md transition-colors flex items-center gap-1",
                                            filter === type
                                                ? "bg-purple-500/30 text-purple-300"
                                                : "text-white/50 hover:text-white/80 hover:bg-white/5"
                                        )}
                                    >
                                        {type.charAt(0).toUpperCase() + type.slice(1)}
                                        <span className="text-[10px] opacity-60">({typeCounts[type]})</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Error Display */}
                        {fetchError && (
                            <div className="px-3 py-2 bg-red-500/10 border-b border-red-500/20">
                                <p className="text-xs text-red-400 flex items-center gap-1">
                                    <AlertCircle className="w-3 h-3" />
                                    {fetchError}
                                </p>
                            </div>
                        )}

                        {/* Models List */}
                        <div className="overflow-y-auto max-h-[320px] p-2 bg-transparent">
                            {modelsLoading ? (
                                <div className="flex items-center justify-center py-8">
                                    <Loader2 className="w-6 h-6 text-purple-400 animate-spin" />
                                </div>
                            ) : filteredModels.length === 0 ? (
                                <div className="p-4 text-center text-white/40 text-sm">
                                    {searchQuery ? (
                                        <>No models matching &quot;{searchQuery}&quot;</>
                                    ) : (
                                        <>No {filter === 'all' ? '' : filter} models found</>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {filteredModels.map(model => {
                                        const limited = isRateLimited(model.id);
                                        return (
                                            <button
                                                key={model.id}
                                                onClick={() => {
                                                    if (!limited) {
                                                        setSelectedModel(model.id, model.name);
                                                        setIsOpen(false);
                                                        setSearchQuery('');
                                                    }
                                                }}
                                                disabled={limited}
                                                className={cn(
                                                    "w-full flex items-center gap-3 px-2 py-2 rounded-lg",
                                                    "hover:bg-white/5 transition-colors text-left",
                                                    selectedModel === model.id && "bg-purple-500/20",
                                                    limited && "opacity-50 cursor-not-allowed"
                                                )}
                                            >
                                                <div className={cn(
                                                    "w-8 h-8 rounded-lg flex items-center justify-center",
                                                    "bg-gradient-to-br",
                                                    PROVIDER_COLORS[model.provider] || "from-gray-500 to-gray-600"
                                                )}>
                                                    {model.id === "vanta-best" ? (
                                                        <Sparkles className="w-4 h-4 text-white" />
                                                    ) : model.type === "image" ? (
                                                        <ImageIcon className="w-4 h-4 text-white" />
                                                    ) : model.type === "video" ? (
                                                        <Video className="w-4 h-4 text-white" />
                                                    ) : model.type === "search" ? (
                                                        <Search className="w-4 h-4 text-white" />
                                                    ) : (
                                                        <Brain className="w-4 h-4 text-white" />
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-sm font-medium text-white truncate">
                                                            {model.name}
                                                        </span>
                                                        {model.isFree && (
                                                            <span className="px-1.5 py-0.5 text-[10px] font-medium bg-green-500/20 text-green-400 rounded">
                                                                FREE
                                                            </span>
                                                        )}
                                                        {limited && (
                                                            <span className="px-1.5 py-0.5 text-[10px] font-medium bg-red-500/20 text-red-400 rounded flex items-center gap-1">
                                                                <AlertCircle className="w-2 h-2" />
                                                                Limited
                                                            </span>
                                                        )}
                                                    </div>
                                                    {model.description && (
                                                        <p className="text-xs text-white/40 truncate">
                                                            {model.description}
                                                        </p>
                                                    )}
                                                </div>
                                                {selectedModel === model.id && (
                                                    <Check className="w-4 h-4 text-purple-400 flex-shrink-0" />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-2 border-t border-white/10 bg-black/20">
                            <p className="text-[10px] text-white/30 text-center">
                                {filteredModels.length} models
                            </p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

