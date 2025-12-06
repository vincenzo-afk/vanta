"use client"

import React, { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Brain, ChevronDown, Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"
import { ShiningText } from "./shining-text"
import { CodeBlock } from "./code-block"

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
    const [isCopied, setIsCopied] = useState(false)

    // Format thinking time
    const timeLabel = thinkingTime < 60
        ? `Thought for ${thinkingTime} second${thinkingTime !== 1 ? 's' : ''}`
        : `Thought for ${Math.floor(thinkingTime / 60)}m ${thinkingTime % 60}s`

    const handleCopy = async () => {
        await navigator.clipboard.writeText(answer)
        setIsCopied(true)
        setTimeout(() => setIsCopied(false), 2000)
    }

    // Parse content for code blocks
    const parseContent = (content: string) => {
        const parts = []
        const regex = /```(\w+)?\n([\s\S]*?)```/g
        let lastIndex = 0
        let match

        while ((match = regex.exec(content)) !== null) {
            // Text before code
            if (match.index > lastIndex) {
                parts.push({
                    type: 'text',
                    content: content.slice(lastIndex, match.index)
                })
            }

            // Code block
            parts.push({
                type: 'code',
                language: match[1] || 'text',
                content: match[2]
            })

            lastIndex = regex.lastIndex
        }

        // Remaining text
        if (lastIndex < content.length) {
            parts.push({
                type: 'text',
                content: content.slice(lastIndex)
            })
        }

        return parts
    }

    const contentParts = parseContent(answer)

    return (
        <div className={cn("flex flex-col gap-4 w-full max-w-full", className)}>
            {/* Thinking Block */}
            {thinking && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-xl border border-white/5 bg-neutral-900/40 backdrop-blur-sm overflow-hidden transition-colors hover:border-white/10"
                >
                    {/* Header - Always visible */}
                    <button
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors group"
                    >
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <div className="absolute inset-0 bg-amber-500/20 blur-lg rounded-full" />
                                <div className="relative p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 group-hover:border-amber-500/30 transition-colors">
                                    <Brain className="h-4 w-4 text-amber-400" />
                                </div>
                            </div>
                            {isComplete ? (
                                <span className="text-sm font-medium text-neutral-400 group-hover:text-neutral-300 transition-colors">
                                    {timeLabel}
                                </span>
                            ) : (
                                <ShiningText
                                    text="Thinking Process..."
                                    className="text-sm font-medium"
                                />
                            )}
                        </div>
                        <motion.div
                            animate={{ rotate: isExpanded ? 180 : 0 }}
                            transition={{ duration: 0.2 }}
                        >
                            <ChevronDown className="h-4 w-4 text-neutral-500 group-hover:text-neutral-400 transition-colors" />
                        </motion.div>
                    </button>

                    {/* Expandable Content */}
                    <AnimatePresence>
                        {isExpanded && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2, ease: "easeInOut" }}
                            >
                                <div className="px-4 pb-4 pt-2 border-t border-white/5">
                                    <div className="prose prose-invert prose-sm max-w-none">
                                        <pre className="whitespace-pre-wrap font-mono text-xs sm:text-sm text-neutral-400 leading-relaxed bg-transparent p-0 border-none">
                                            {thinking}
                                        </pre>
                                    </div>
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
                    className="group relative rounded-xl border border-white/5 bg-neutral-900/20 backdrop-blur-md px-4 py-4 sm:px-6 sm:py-5"
                >
                    {/* Copy Button */}
                    <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                            onClick={handleCopy}
                            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-neutral-400 hover:text-neutral-200 transition-colors"
                            title="Copy full answer"
                        >
                            {isCopied ? (
                                <Check className="h-4 w-4" />
                            ) : (
                                <Copy className="h-4 w-4" />
                            )}
                        </button>
                    </div>

                    <div className="space-y-4">
                        {contentParts.map((part, index) => (
                            <React.Fragment key={index}>
                                {part.type === 'code' ? (
                                    <div className="my-4 overflow-hidden rounded-lg">
                                        <CodeBlock
                                            language={part.language || 'text'}
                                            filename={part.language || 'code'}
                                            code={part.content}
                                        />
                                    </div>
                                ) : (
                                    <div className="prose prose-invert prose-neutral max-w-none">
                                        <p className="whitespace-pre-wrap text-base sm:text-lg text-neutral-200 leading-relaxed">
                                            {part.content}
                                        </p>
                                    </div>
                                )}
                            </React.Fragment>
                        ))}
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
