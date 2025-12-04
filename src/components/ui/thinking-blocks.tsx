"use client"

import React, { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Brain, ChevronDown, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"
import { ShiningText } from "./shining-text"

interface ThinkingBlocksProps {
    thinking: string
    answer: string
    thinkingTime?: number // seconds
    isComplete?: boolean
    className?: string
}

export function ThinkingBlocks({
    thinking,
    answer,
    thinkingTime = 3,
    isComplete = true,
    className
}: ThinkingBlocksProps) {
    const [isExpanded, setIsExpanded] = useState(false)

    // Format thinking time
    const timeLabel = thinkingTime < 60
        ? `Thought for ${thinkingTime} second${thinkingTime !== 1 ? 's' : ''}`
        : `Thought for ${Math.floor(thinkingTime / 60)}m ${thinkingTime % 60}s`

    return (
        <div className={cn("flex flex-col gap-3 w-full", className)}>
            {/* Thinking Block */}
            {thinking && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-neutral-700/50 bg-neutral-800/50 overflow-hidden"
                >
                    {/* Header - Always visible */}
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="w-full flex items-center justify-between px-4 py-3 hover:bg-neutral-700/30 transition-colors"
                    >
                        <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded-lg bg-amber-500/20">
                                <Brain className="h-4 w-4 text-amber-400" />
                            </div>
                            {isComplete ? (
                                <span className="text-sm font-medium text-neutral-300">
                                    {timeLabel}
                                </span>
                            ) : (
                                <ShiningText
                                    text="Thinking..."
                                    className="text-sm font-medium"
                                />
                            )}
                        </div>
                        <motion.div
                            animate={{ rotate: isExpanded ? 180 : 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <ChevronDown className="h-4 w-4 text-neutral-500" />
                        </motion.div>
                    </button>

                    {/* Expandable Content */}
                    <AnimatePresence>
                        {isExpanded && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                            >
                                <div className="px-4 pb-4 pt-1 border-t border-neutral-700/30">
                                    <pre className="whitespace-pre-wrap font-sans text-sm text-neutral-300 leading-relaxed">
                                        {thinking}
                                    </pre>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </motion.div>
            )}

            {/* Answer Block */}
            {answer && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: thinking ? 0.1 : 0 }}
                    className="rounded-xl border border-neutral-700/30 bg-neutral-800/30 px-4 py-3"
                >
                    <div className="prose prose-invert prose-sm max-w-none">
                        <pre className="whitespace-pre-wrap font-sans text-base sm:text-lg text-neutral-100 leading-relaxed m-0 bg-transparent p-0">
                            {answer}
                        </pre>
                    </div>
                </motion.div>
            )}
        </div>
    )
}

// Utility function to parse the raw response
export function splitThinking(raw: string): { thinking: string; answer: string; hasThinking: boolean } {
    const tIdx = raw.indexOf('THINKING_STATE:')
    const aIdx = raw.indexOf('FINAL_ANSWER:')

    if (tIdx === -1 || aIdx === -1) {
        return { thinking: '', answer: raw, hasThinking: false }
    }

    const thinking = raw
        .slice(tIdx + 'THINKING_STATE:'.length, aIdx)
        .trim()
    const answer = raw
        .slice(aIdx + 'FINAL_ANSWER:'.length)
        .trim()

    return { thinking, answer, hasThinking: true }
}

export default ThinkingBlocks
