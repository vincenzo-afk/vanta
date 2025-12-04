"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Brain, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useThinkingStore } from "@/lib/useThinkingStore";

interface ThinkIconProps {
    className?: string;
}

export function ThinkIcon({ className }: ThinkIconProps) {
    const { thinkMode, toggleThinkMode, isThinking } = useThinkingStore();

    return (
        <motion.button
            onClick={toggleThinkMode}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className={cn(
                "relative flex items-center gap-2 px-3 py-1.5 rounded-xl",
                "border transition-all duration-300",
                thinkMode
                    ? "bg-gradient-to-r from-purple-600/30 to-pink-600/30 border-purple-500/50 shadow-lg shadow-purple-500/20"
                    : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20",
                className
            )}
        >
            {/* Brain Icon with Animation */}
            <motion.div
                animate={thinkMode ? {
                    rotate: [0, 5, -5, 0],
                    scale: [1, 1.1, 1]
                } : {}}
                transition={{
                    duration: 2,
                    repeat: thinkMode ? Infinity : 0,
                    ease: "easeInOut"
                }}
                className="relative"
            >
                <Brain className={cn(
                    "w-4 h-4 transition-colors",
                    thinkMode ? "text-purple-400" : "text-white/60"
                )} />

                {/* Sparkle effect when active */}
                <AnimatePresence>
                    {thinkMode && (
                        <motion.div
                            initial={{ opacity: 0, scale: 0 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0 }}
                            className="absolute -top-1 -right-1"
                        >
                            <Sparkles className="w-2 h-2 text-yellow-400" />
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>

            {/* Label */}
            <AnimatePresence mode="wait">
                <motion.span
                    key={thinkMode ? "on" : "off"}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className={cn(
                        "text-xs font-medium whitespace-nowrap",
                        thinkMode ? "text-purple-300" : "text-white/50"
                    )}
                >
                    Think: {thinkMode ? "ON" : "OFF"}
                </motion.span>
            </AnimatePresence>

            {/* Thinking Indicator */}
            <AnimatePresence>
                {isThinking && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0 }}
                    >
                        <Loader2 className="w-3 h-3 text-purple-400 animate-spin" />
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Pulse ring when active */}
            {thinkMode && (
                <motion.div
                    className="absolute inset-0 rounded-xl border-2 border-purple-500/50"
                    animate={{
                        scale: [1, 1.1, 1],
                        opacity: [0.5, 0, 0.5],
                    }}
                    transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                    }}
                />
            )}
        </motion.button>
    );
}
