"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    X,
    Brain,
    Target,
    Lightbulb,
    AlertCircle,
    Heart,
    Trash2,
    ChevronRight,
    Clock,
    Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useThinkingStore, InferJSON } from "@/lib/useThinkingStore";

interface ThinkingPanelProps {
    className?: string;
}

export function ThinkingPanel({ className }: ThinkingPanelProps) {
    const {
        thinkMode,
        currentThinking,
        thinkingHistory,
        isThinking,
        clearThinking,
        clearHistory,
        setCurrentThinking
    } = useThinkingStore();

    const [showHistory, setShowHistory] = React.useState(false);

    // Only show if think mode is on and we have thinking data
    const shouldShow = thinkMode && (currentThinking || isThinking);

    return (
        <AnimatePresence>
            {shouldShow && (
                <motion.div
                    initial={{ opacity: 0, x: 300 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 300 }}
                    transition={{ type: "spring", damping: 25, stiffness: 200 }}
                    className={cn(
                        "fixed right-0 top-0 bottom-0 w-80 md:w-96 z-50",
                        "bg-gray-900/95 backdrop-blur-xl border-l border-white/10",
                        "flex flex-col shadow-2xl shadow-purple-500/10",
                        className
                    )}
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-white/10">
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center">
                                <Brain className="w-4 h-4 text-white" />
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-white">Thinking Analysis</h3>
                                <p className="text-[10px] text-white/40">Powered by Claude</p>
                            </div>
                        </div>
                        <button
                            onClick={clearThinking}
                            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
                        >
                            <X className="w-4 h-4 text-white/60" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-4">
                        {isThinking ? (
                            <ThinkingLoader />
                        ) : currentThinking ? (
                            <ThinkingContent thinking={currentThinking} />
                        ) : null}
                    </div>

                    {/* History Toggle */}
                    {thinkingHistory.length > 0 && (
                        <div className="border-t border-white/10">
                            <button
                                onClick={() => setShowHistory(!showHistory)}
                                className="w-full flex items-center justify-between p-3 hover:bg-white/5 transition-colors"
                            >
                                <span className="text-xs text-white/60 flex items-center gap-2">
                                    <Clock className="w-3 h-3" />
                                    History ({thinkingHistory.length})
                                </span>
                                <ChevronRight className={cn(
                                    "w-4 h-4 text-white/40 transition-transform",
                                    showHistory && "rotate-90"
                                )} />
                            </button>

                            <AnimatePresence>
                                {showHistory && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden"
                                    >
                                        <div className="p-2 max-h-48 overflow-y-auto space-y-2">
                                            {thinkingHistory.map((item, idx) => (
                                                <button
                                                    key={idx}
                                                    onClick={() => setCurrentThinking(item)}
                                                    className="w-full text-left p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
                                                >
                                                    <p className="text-xs text-white/80 line-clamp-1">
                                                        {item.core_thought}
                                                    </p>
                                                    <p className="text-[10px] text-white/40 mt-1">
                                                        {item.timestamp && new Date(item.timestamp).toLocaleTimeString()}
                                                    </p>
                                                </button>
                                            ))}
                                        </div>
                                        <button
                                            onClick={clearHistory}
                                            className="w-full flex items-center justify-center gap-2 p-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                                        >
                                            <Trash2 className="w-3 h-3" />
                                            Clear History
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
}

function ThinkingLoader() {
    return (
        <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="relative"
            >
                <Brain className="w-12 h-12 text-purple-400" />
                <motion.div
                    className="absolute inset-0 border-2 border-purple-500/50 rounded-full"
                    animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 1.5, repeat: Infinity }}
                />
            </motion.div>
            <div className="text-center">
                <p className="text-sm text-white/80">Analyzing your thoughts...</p>
                <p className="text-xs text-white/40 mt-1">Understanding intent and context</p>
            </div>
        </div>
    );
}

function ThinkingContent({ thinking }: { thinking: InferJSON }) {
    return (
        <div className="space-y-4">
            {/* Core Thought */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-xl bg-gradient-to-br from-purple-500/20 to-pink-500/20 border border-purple-500/30"
            >
                <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-4 h-4 text-purple-400" />
                    <span className="text-xs font-medium text-purple-300">Core Thought</span>
                </div>
                <p className="text-sm text-white">{thinking.core_thought}</p>
            </motion.div>

            {/* Confidence */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="flex items-center gap-3"
            >
                <span className="text-xs text-white/40">Confidence</span>
                <div className="flex-1 h-2 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${thinking.confidence * 100}%` }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="h-full bg-gradient-to-r from-green-500 to-emerald-500"
                    />
                </div>
                <span className="text-xs text-white/60">{Math.round(thinking.confidence * 100)}%</span>
            </motion.div>

            {/* Intentions */}
            {thinking.intentions.length > 0 && (
                <ThinkingCard
                    icon={<Target className="w-4 h-4" />}
                    title="Intentions"
                    items={thinking.intentions}
                    color="blue"
                    delay={0.2}
                />
            )}

            {/* Assumptions */}
            {thinking.assumptions.length > 0 && (
                <ThinkingCard
                    icon={<Lightbulb className="w-4 h-4" />}
                    title="Assumptions"
                    items={thinking.assumptions}
                    color="yellow"
                    delay={0.3}
                />
            )}

            {/* Knowledge Gaps */}
            {thinking.knowledge_gaps.length > 0 && (
                <ThinkingCard
                    icon={<AlertCircle className="w-4 h-4" />}
                    title="Knowledge Gaps"
                    items={thinking.knowledge_gaps}
                    color="orange"
                    delay={0.4}
                />
            )}

            {/* Emotional State */}
            {thinking.emotional_state && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="p-3 rounded-xl bg-pink-500/10 border border-pink-500/20"
                >
                    <div className="flex items-center gap-2 mb-1">
                        <Heart className="w-4 h-4 text-pink-400" />
                        <span className="text-xs font-medium text-pink-300">Emotional State</span>
                    </div>
                    <p className="text-sm text-white/80">{thinking.emotional_state}</p>
                </motion.div>
            )}
        </div>
    );
}

function ThinkingCard({
    icon,
    title,
    items,
    color,
    delay
}: {
    icon: React.ReactNode;
    title: string;
    items: string[];
    color: 'blue' | 'yellow' | 'orange';
    delay: number;
}) {
    const colorClasses = {
        blue: "bg-blue-500/10 border-blue-500/20 text-blue-300",
        yellow: "bg-yellow-500/10 border-yellow-500/20 text-yellow-300",
        orange: "bg-orange-500/10 border-orange-500/20 text-orange-300",
    };

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay }}
            className={cn("p-3 rounded-xl border", colorClasses[color])}
        >
            <div className="flex items-center gap-2 mb-2">
                {icon}
                <span className="text-xs font-medium">{title}</span>
            </div>
            <ul className="space-y-1">
                {items.map((item, idx) => (
                    <li key={idx} className="text-sm text-white/70 flex items-start gap-2">
                        <span className="text-white/30 mt-1">•</span>
                        {item}
                    </li>
                ))}
            </ul>
        </motion.div>
    );
}
