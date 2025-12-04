"use client"

import React from "react"
import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

interface ThoughtBubbleProps {
    thinkingLine: string
    answer: string
    className?: string
}

export function ThoughtBubble({ thinkingLine, answer, className }: ThoughtBubbleProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
                "inline-flex w-full flex-col gap-2 rounded-2xl bg-neutral-900 px-4 py-3 text-sm text-zinc-50",
                className
            )}
        >
            {/* Top thinking row */}
            {thinkingLine && (
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-neutral-800 text-[10px]">
                        💭
                    </span>
                    <span className="line-clamp-1">{thinkingLine}</span>
                </div>
            )}

            {/* Divider */}
            {thinkingLine && <div className="h-px w-full bg-neutral-800" />}

            {/* Main answer */}
            <div className="whitespace-pre-wrap text-base sm:text-lg leading-relaxed text-zinc-100">
                {answer}
            </div>
        </motion.div>
    )
}

// Parser for the model text
export function parseThinkingAndAnswer(raw: string): { thinkingLine: string; answer: string; hasThinking: boolean } {
    const lines = raw.trim().split('\n')

    // Check for [THINKING_LINE] format
    if (raw.includes('[THINKING_LINE]') || raw.includes('[ANSWER]')) {
        const thinkingLine = lines[0].replace(/^\[THINKING_LINE\]\s*/i, '').trim()
        const answer = lines.slice(1).join('\n').replace(/^\[ANSWER\]\s*/i, '').trim()
        return { thinkingLine, answer, hasThinking: true }
    }

    // Check for THINKING_STATE format (fallback)
    const tIdx = raw.indexOf('THINKING_STATE:')
    const aIdx = raw.indexOf('FINAL_ANSWER:')

    if (tIdx !== -1 && aIdx !== -1) {
        const thinking = raw.slice(tIdx + 'THINKING_STATE:'.length, aIdx).trim()
        // Get first sentence as thinking line
        const thinkingLine = thinking.split('.')[0] + '.'
        const answer = raw.slice(aIdx + 'FINAL_ANSWER:'.length).trim()
        return { thinkingLine, answer, hasThinking: true }
    }

    // No structured format found
    return { thinkingLine: '', answer: raw, hasThinking: false }
}

export default ThoughtBubble
