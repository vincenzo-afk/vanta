"use client";

import React, { useRef, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronUp, ChevronDown, Copy, RotateCcw, Brain, Search, Sparkles, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { CodeBlock } from "./code-block";

interface Message {
    role: 'user' | 'assistant';
    content: string;
    files?: File[];
    isLoading?: boolean;
    isImageGeneration?: boolean;
    isVideoGeneration?: boolean;
    generatedUrl?: string;
    isGenerating?: boolean;
    usedModel?: string;
    usedModelName?: string;
    thinkingLine?: string;
    answer?: string;
    hasThinking?: boolean;
    thinkingTime?: number;
    searchContext?: string;
    hasSearch?: boolean;
}

interface QAPair {
    question: Message;
    answer?: Message;
    index: number;
}

interface FullPageChatProps {
    messages: Message[];
    onCopy?: (content: string) => void;
    onRegenerate?: (index: number) => void;
    className?: string;
}

export function FullPageChat({
    messages,
    onCopy,
    onRegenerate,
    className,
}: FullPageChatProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [copied, setCopied] = useState(false);

    // Group messages into Q&A pairs
    const qaPairs: QAPair[] = [];
    for (let i = 0; i < messages.length; i += 2) {
        const question = messages[i];
        const answer = messages[i + 1];
        if (question?.role === 'user') {
            qaPairs.push({
                question,
                answer: answer?.role === 'assistant' ? answer : undefined,
                index: i,
            });
        }
    }

    // Navigate between Q&A pairs
    const goToNext = () => {
        if (currentIndex < qaPairs.length - 1) {
            setCurrentIndex(currentIndex + 1);
        }
    };

    const goToPrev = () => {
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
        }
    };

    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown' || e.key === 'PageDown') {
                e.preventDefault();
                goToNext();
            } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
                e.preventDefault();
                goToPrev();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [currentIndex, qaPairs.length]);

    // Auto-scroll to latest when new message arrives
    useEffect(() => {
        if (qaPairs.length > 0) {
            setCurrentIndex(qaPairs.length - 1);
        }
    }, [qaPairs.length]);

    // Handle copy
    const handleCopy = (content: string) => {
        onCopy?.(content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // Clean user message
    const cleanUserMessage = (content: string) => {
        return content
            .replace(/^\[Search\+Think\]\s*/i, '')
            .replace(/^\[Think\+Search\]\s*/i, '')
            .replace(/^\[Search\]\s*/i, '')
            .replace(/^\[Think\]\s*/i, '');
    };

    // Render markdown-like content
    const renderContent = (content: string) => {
        // Check for code blocks
        if (content.includes('```')) {
            const parts = content.split(/(```[\s\S]*?```)/);
            return parts.map((part, idx) => {
                if (part.startsWith('```')) {
                    const lines = part.slice(3, -3).split('\n');
                    const language = lines[0] || 'text';
                    const code = lines.slice(1).join('\n');
                    return (
                        <CodeBlock
                            key={idx}
                            language={language}
                            filename={language}
                            code={code}
                        />
                    );
                }
                return (
                    <p key={idx} className="text-lg md:text-xl text-gray-200 leading-relaxed whitespace-pre-wrap">
                        {part}
                    </p>
                );
            });
        }

        return (
            <p className="text-lg md:text-xl text-gray-200 leading-relaxed whitespace-pre-wrap">
                {content}
            </p>
        );
    };

    if (qaPairs.length === 0) {
        return null;
    }

    const currentPair = qaPairs[currentIndex];

    return (
        <div className={cn("relative h-full w-full overflow-hidden", className)}>
            <AnimatePresence mode="wait">
                <motion.div
                    key={currentIndex}
                    initial={{ opacity: 0, y: 50 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -50 }}
                    transition={{ duration: 0.3, ease: "easeOut" }}
                    className="h-full w-full flex flex-col"
                >
                    {/* Scrollable content area */}
                    <div className="flex-1 overflow-y-auto px-4 md:px-8 py-8">
                        <div className="max-w-4xl mx-auto space-y-8">

                            {/* Question Section */}
                            <motion.div
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.1 }}
                                className="space-y-4"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="h-12 w-12 rounded-full overflow-hidden ring-2 ring-purple-500/50 flex-shrink-0">
                                        <Image
                                            src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64&h=64&q=80&crop=faces&fit=crop"
                                            alt="User"
                                            width={48}
                                            height={48}
                                            className="object-cover"
                                        />
                                    </div>
                                    <div>
                                        <span className="text-lg font-semibold text-white">You</span>
                                        <span className="text-sm text-gray-500 ml-2">Question {currentIndex + 1}</span>
                                    </div>
                                </div>

                                {/* Question Text - Big and Bold */}
                                <div className="pl-0 md:pl-16">
                                    <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight">
                                        {cleanUserMessage(currentPair.question.content)}
                                    </h1>
                                </div>
                            </motion.div>

                            {/* Answer Section */}
                            {currentPair.answer && (
                                <motion.div
                                    initial={{ opacity: 0, y: 30 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className="space-y-6 mt-8"
                                >
                                    {/* Thinking Section - if available */}
                                    {currentPair.answer.hasThinking && currentPair.answer.thinkingLine && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            className="bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border border-amber-500/20 rounded-2xl p-5 backdrop-blur-sm"
                                        >
                                            <div className="flex items-center gap-3 mb-3">
                                                <div className="p-2 rounded-lg bg-amber-500/20">
                                                    <Brain className="h-5 w-5 text-amber-400" />
                                                </div>
                                                <span className="text-amber-300 font-semibold">AI Thinking Process</span>
                                                {currentPair.answer.thinkingTime && (
                                                    <span className="text-xs text-amber-500/70 ml-auto">
                                                        {currentPair.answer.thinkingTime}ms
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-amber-200/80 text-sm md:text-base leading-relaxed pl-12">
                                                {currentPair.answer.thinkingLine}
                                            </p>
                                        </motion.div>
                                    )}

                                    {/* Search Context - if available */}
                                    {(currentPair.answer.hasSearch || currentPair.answer.content.includes('Web Search Results')) && (
                                        <motion.div
                                            initial={{ opacity: 0, height: 0 }}
                                            animate={{ opacity: 1, height: "auto" }}
                                            className="bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-blue-500/10 border border-blue-500/20 rounded-2xl p-5 backdrop-blur-sm"
                                        >
                                            <div className="flex items-center gap-3 mb-3">
                                                <div className="p-2 rounded-lg bg-blue-500/20">
                                                    <Search className="h-5 w-5 text-blue-400" />
                                                </div>
                                                <span className="text-blue-300 font-semibold">Web Search Results</span>
                                            </div>
                                            <p className="text-blue-200/80 text-sm leading-relaxed pl-12">
                                                {currentPair.answer.searchContext
                                                    ? "Web search results have been incorporated to provide accurate, up-to-date information."
                                                    : "Search results have been incorporated into this response."}
                                            </p>
                                        </motion.div>
                                    )}

                                    {/* Answer Header */}
                                    <div className="flex items-center gap-3">
                                        <div className="h-12 w-12 rounded-full overflow-hidden ring-2 ring-cyan-500/50 flex-shrink-0">
                                            <Image
                                                src="/logo.jpg"
                                                alt="Vanta"
                                                width={48}
                                                height={48}
                                                className="object-cover"
                                            />
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-lg font-semibold text-white">Vanta</span>
                                            {currentPair.answer.usedModelName && (
                                                <span className="text-xs px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                                    {currentPair.answer.usedModelName}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Answer Content */}
                                    <div className="pl-0 md:pl-16">
                                        {currentPair.answer.isLoading ? (
                                            <div className="flex items-center gap-4">
                                                <div className="flex space-x-2">
                                                    {[0, 1, 2].map((i) => (
                                                        <motion.div
                                                            key={i}
                                                            className="h-3 w-3 rounded-full bg-purple-500"
                                                            animate={{
                                                                y: [0, -12, 0],
                                                                opacity: [0.5, 1, 0.5]
                                                            }}
                                                            transition={{
                                                                duration: 0.8,
                                                                repeat: Infinity,
                                                                delay: i * 0.15,
                                                            }}
                                                        />
                                                    ))}
                                                </div>
                                                <span className="text-gray-400 text-lg">
                                                    {currentPair.answer.content || 'Generating response...'}
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="prose prose-invert prose-lg max-w-none">
                                                {currentPair.answer.hasThinking && currentPair.answer.answer ? (
                                                    renderContent(currentPair.answer.answer)
                                                ) : (
                                                    renderContent(currentPair.answer.content)
                                                )}
                                            </div>
                                        )}

                                        {/* Action Buttons */}
                                        {!currentPair.answer.isLoading && (
                                            <div className="flex items-center gap-3 mt-8 pt-6 border-t border-white/10">
                                                <button
                                                    onClick={() => handleCopy(currentPair.answer?.content || '')}
                                                    className={cn(
                                                        "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all",
                                                        copied
                                                            ? "bg-green-500/20 text-green-400 border border-green-500/30"
                                                            : "bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white border border-white/10"
                                                    )}
                                                >
                                                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                                    {copied ? 'Copied!' : 'Copy'}
                                                </button>
                                                <button
                                                    onClick={() => onRegenerate?.(currentPair.index + 1)}
                                                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all text-sm font-medium border border-white/10"
                                                >
                                                    <RotateCcw className="h-4 w-4" />
                                                    Regenerate
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </div>
                    </div>
                </motion.div>
            </AnimatePresence>

            {/* Navigation Controls - Only show if multiple Q&A pairs */}
            {qaPairs.length > 1 && (
                <div className="absolute right-6 top-1/2 -translate-y-1/2 flex flex-col gap-3 z-20">
                    <button
                        onClick={goToPrev}
                        disabled={currentIndex === 0}
                        className={cn(
                            "p-3 rounded-xl transition-all",
                            currentIndex === 0
                                ? "bg-white/5 text-gray-600 cursor-not-allowed"
                                : "bg-white/10 hover:bg-white/20 text-white"
                        )}
                    >
                        <ChevronUp className="h-5 w-5" />
                    </button>

                    <div className="text-center text-sm text-gray-500 py-2">
                        {currentIndex + 1}/{qaPairs.length}
                    </div>

                    <button
                        onClick={goToNext}
                        disabled={currentIndex === qaPairs.length - 1}
                        className={cn(
                            "p-3 rounded-xl transition-all",
                            currentIndex === qaPairs.length - 1
                                ? "bg-white/5 text-gray-600 cursor-not-allowed"
                                : "bg-white/10 hover:bg-white/20 text-white"
                        )}
                    >
                        <ChevronDown className="h-5 w-5" />
                    </button>
                </div>
            )}
        </div>
    );
}

export default FullPageChat;
