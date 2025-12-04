"use client"

import React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Brain, Lightbulb, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react"
import { cn } from "@/lib/utils"

interface ThinkingStep {
    title: string
    content: string
}

interface ChainOfThoughtProps {
    thinking: string
    answer: string
    isComplete?: boolean
    className?: string
}

// Parse thinking content into steps
function parseThinkingSteps(thinking: string): ThinkingStep[] {
    const steps: ThinkingStep[] = []

    // Try to parse structured steps
    const stepMatches = thinking.match(/Step\s*\d+[:\-]?\s*([^\n]+(?:\n(?!Step\s*\d)[^\n]*)*)*/gi)

    if (stepMatches && stepMatches.length > 0) {
        stepMatches.forEach((match, index) => {
            const titleMatch = match.match(/Step\s*\d+[:\-]?\s*\[?([^\]\n]+)\]?/i)
            const title = titleMatch ? titleMatch[1].trim() : `Step ${index + 1}`
            const content = match.replace(/Step\s*\d+[:\-]?\s*\[?[^\]\n]*\]?\s*/i, '').trim()

            steps.push({ title, content })
        })
    } else {
        // If no structured steps, split by paragraphs
        const paragraphs = thinking.split('\n\n').filter(p => p.trim())
        paragraphs.forEach((para, index) => {
            steps.push({
                title: index === 0 ? 'Analysis' : index === 1 ? 'Reasoning' : index === 2 ? 'Verification' : `Thought ${index + 1}`,
                content: para.trim()
            })
        })
    }

    return steps
}

export function ChainOfThought({ thinking, answer, isComplete = true, className }: ChainOfThoughtProps) {
    const [isExpanded, setIsExpanded] = React.useState(true)
    const steps = parseThinkingSteps(thinking)

    return (
        <div className={cn("w-full space-y-4", className)}>
            {/* Thinking Section */}
            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 overflow-hidden">
                {/* Header */}
                <button
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="w-full flex items-center justify-between p-4 hover:bg-purple-500/10 transition-colors"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-purple-500/20">
                            <Brain className="h-5 w-5 text-purple-400" />
                        </div>
                        <div className="text-left">
                            <h4 className="text-sm font-semibold text-purple-300">Chain of Thought</h4>
                            <p className="text-xs text-gray-500">
                                {isComplete ? `${steps.length} reasoning steps` : 'Analyzing...'}
                            </p>
                        </div>
                    </div>
                    {isExpanded ? (
                        <ChevronUp className="h-5 w-5 text-gray-400" />
                    ) : (
                        <ChevronDown className="h-5 w-5 text-gray-400" />
                    )}
                </button>

                {/* Steps */}
                <AnimatePresence>
                    {isExpanded && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                        >
                            <div className="px-4 pb-4 space-y-3">
                                {steps.map((step, index) => (
                                    <motion.div
                                        key={index}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: index * 0.1 }}
                                        className="flex gap-3"
                                    >
                                        {/* Step Indicator */}
                                        <div className="flex flex-col items-center">
                                            <div className={cn(
                                                "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold",
                                                isComplete
                                                    ? "bg-green-500/20 text-green-400"
                                                    : index <= steps.length - 1
                                                        ? "bg-purple-500/20 text-purple-400"
                                                        : "bg-gray-500/20 text-gray-500"
                                            )}>
                                                {isComplete ? (
                                                    <CheckCircle2 className="h-4 w-4" />
                                                ) : (
                                                    index + 1
                                                )}
                                            </div>
                                            {index < steps.length - 1 && (
                                                <div className="w-0.5 flex-1 bg-purple-500/20 mt-1" />
                                            )}
                                        </div>

                                        {/* Step Content */}
                                        <div className="flex-1 pb-3">
                                            <h5 className="text-sm font-semibold text-gray-200 mb-1">
                                                {step.title}
                                            </h5>
                                            <p className="text-sm text-gray-400 leading-relaxed">
                                                {step.content}
                                            </p>
                                        </div>
                                    </motion.div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            {/* Answer Section */}
            {answer && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-xl border border-green-500/20 bg-green-500/5 p-4"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="p-2 rounded-lg bg-green-500/20">
                            <Lightbulb className="h-5 w-5 text-green-400" />
                        </div>
                        <h4 className="text-sm font-semibold text-green-300">Final Answer</h4>
                    </div>
                    <div className="text-base sm:text-lg text-gray-100 leading-relaxed">
                        {answer}
                    </div>
                </motion.div>
            )}
        </div>
    )
}

// Utility to parse AI response with <thinking> and <answer> tags
export function parseChainOfThought(response: string): { thinking: string; answer: string; hasCoT: boolean } {
    const thinkingMatch = response.match(/<thinking>([\s\S]*?)<\/thinking>/i)
    const answerMatch = response.match(/<answer>([\s\S]*?)<\/answer>/i)

    if (thinkingMatch && answerMatch) {
        return {
            thinking: thinkingMatch[1].trim(),
            answer: answerMatch[1].trim(),
            hasCoT: true
        }
    }

    // Fallback - no structured CoT found
    return {
        thinking: '',
        answer: response,
        hasCoT: false
    }
}

export default ChainOfThought
