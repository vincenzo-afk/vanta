"use client";

import React, { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Copy, RotateCcw, Brain, Search, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import { CodeBlock } from "./code-block";
import type { WebSearchResult } from "@/lib/search-types";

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
    searchResults?: WebSearchResult[];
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
    const bottomRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState(false);
    const [showScrollButton, setShowScrollButton] = useState(false);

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

    // Handle scroll to show/hide button
    const handleScroll = () => {
        if (containerRef.current) {
            const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
            const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
            setShowScrollButton(!isNearBottom);
        }
    };

    const scrollToBottom = () => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    // Auto-scroll to latest message
    useEffect(() => {
        // Find the last pair element
        const lastPair = document.getElementById(`qa-pair-${qaPairs.length - 1}`);
        if (lastPair) {
            lastPair.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (bottomRef.current) {
            bottomRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages.length, qaPairs.length]);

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
                    <p key={idx} className="text-xl text-gray-200 leading-relaxed whitespace-pre-wrap">
                        {part}
                    </p>
                );
            });
        }

        return (
            <p className="text-xl text-gray-200 leading-relaxed whitespace-pre-wrap">
                {content}
            </p>
        );
    };

    if (qaPairs.length === 0) {
        return null;
    }

    return (
        <div
            ref={containerRef}
            onScroll={handleScroll}
            className={cn("relative h-full w-full overflow-y-auto scroll-smooth", className)}
        >
            <div className="flex flex-col min-h-full pb-32">
                {qaPairs.map((pair, index) => (
                    <motion.div
                        key={index}
                        id={`qa-pair-${index}`}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, ease: "easeOut" }}
                        className="w-full border-b border-white/5 last:border-0 flex flex-col justify-center min-h-[50vh]"
                    >
                        <div className="px-4 md:px-8 lg:px-12 py-12 md:py-16">
                            <div className="max-w-4xl mx-auto space-y-10">

                                {/* Question Section - Clean Text */}
                                <div className="space-y-4">
                                    {/* Small label */}
                                    <div className="flex items-center gap-3">
                                        <div className="h-10 w-10 rounded-full overflow-hidden ring-2 ring-purple-500/40">
                                            <Image
                                                src="https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64&h=64&q=80&crop=faces&fit=crop"
                                                alt="User"
                                                width={40}
                                                height={40}
                                                className="object-cover"
                                            />
                                        </div>
                                        <span className="text-sm font-medium text-purple-400/80">You asked</span>
                                    </div>

                                    {/* Question Text - Smaller Title */}
                                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-bold leading-tight text-white">
                                        {cleanUserMessage(pair.question.content)}
                                    </h1>
                                </div>

                                {/* Answer Section - Clean Text */}
                                {pair.answer && (
                                    <div className="space-y-6">
                                        {/* Answer header with model info */}
                                        <div className="flex items-center gap-4 flex-wrap">
                                            <div className="flex items-center gap-3">
                                                <div className="h-10 w-10 rounded-full overflow-hidden ring-2 ring-cyan-500/40">
                                                    <Image
                                                        src="/logo.jpg"
                                                        alt="Vanta"
                                                        width={40}
                                                        height={40}
                                                        className="object-cover invert"
                                                    />
                                                </div>
                                                <span className="text-sm font-medium text-cyan-400/80">Vanta</span>
                                            </div>

                                            {/* Model Badge - Prominent */}


                                            {/* Thinking indicator - inline */}
                                            {pair.answer.hasThinking && (
                                                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/25">
                                                    <Brain className="h-3.5 w-3.5 text-amber-400" />
                                                    <span className="text-xs font-medium text-amber-300">
                                                        Deep Thinking
                                                        {pair.answer.thinkingTime && (
                                                            <span className="text-amber-400/70 ml-1">
                                                                • {pair.answer.thinkingTime}ms
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                            )}

                                            {/* Search indicator - inline */}
                                            {(pair.answer.hasSearch || pair.answer.content.includes('Web Search Results')) && (
                                                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/15 border border-blue-500/25">
                                                    <Search className="h-3.5 w-3.5 text-blue-400" />
                                                    <span className="text-xs font-medium text-blue-300">Web Search</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Thinking Content - if available, show as quote */}
                                        {pair.answer.hasThinking && pair.answer.thinkingLine && (
                                            <motion.div
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                className="pl-4 border-l-2 border-amber-500/40 text-amber-200/70 text-sm italic"
                                            >
                                                💭 {pair.answer.thinkingLine}
                                            </motion.div>
                                        )}

                                        {/* Answer Content - Bigger Text */}
                                        <div className="space-y-4">
                                            {pair.answer.isLoading ? (
                                                <div className="flex items-center gap-4">
                                                    <div className="flex space-x-1.5">
                                                        {[0, 1, 2].map((i) => (
                                                            <motion.div
                                                                key={i}
                                                                className="h-2.5 w-2.5 rounded-full bg-gradient-to-r from-purple-500 to-cyan-500"
                                                                animate={{
                                                                    y: [0, -8, 0],
                                                                    opacity: [0.4, 1, 0.4]
                                                                }}
                                                                transition={{
                                                                    duration: 0.5,
                                                                    repeat: Infinity,
                                                                    delay: i * 0.08,
                                                                }}
                                                            />
                                                        ))}
                                                    </div>
                                                    <span className="text-white/60 text-xl">
                                                        {pair.answer.content || 'Thinking...'}
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="text-xl text-gray-100 leading-relaxed">
                                                    {pair.answer.hasThinking && pair.answer.answer ? (
                                                        renderContent(pair.answer.answer)
                                                    ) : (
                                                        renderContent(pair.answer.content)
                                                    )}
                                                </div>
                                            )}

                                            {pair.answer.searchResults && pair.answer.searchResults.length > 0 && (
                                                <div className="mt-6 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
                                                    <div className="mb-3 flex items-center gap-2 text-sm font-medium text-blue-300">
                                                        <Search className="h-4 w-4" />
                                                        Sources searched ({pair.answer.searchResults.length})
                                                    </div>
                                                    <div className="space-y-3">
                                                        {pair.answer.searchResults.map((source, sourceIndex) => (
                                                            <a
                                                                key={`${source.url}-${sourceIndex}`}
                                                                href={source.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="block rounded-lg border border-white/5 p-3 transition-colors hover:bg-white/5"
                                                            >
                                                                <div className="flex items-center justify-between gap-3">
                                                                    <span className="line-clamp-1 text-sm font-medium text-white/90">{sourceIndex + 1}. {source.title}</span>
                                                                    <span className="shrink-0 text-[10px] uppercase tracking-wide text-white/40">{source.fetched ? 'Crawled' : 'Search result'}</span>
                                                                </div>
                                                                <span className="mt-1 block break-all text-xs text-blue-300/70">{source.url}</span>
                                                                <span className="mt-2 block line-clamp-3 text-xs leading-relaxed text-white/55">{source.snippet}</span>
                                                            </a>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Action Buttons - Minimal */}
                                            {!pair.answer.isLoading && (
                                                <div className="flex items-center gap-2 mt-8 pt-6 border-t border-white/5">
                                                    <button
                                                        onClick={() => handleCopy(pair.answer?.content || '')}
                                                        className={cn(
                                                            "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all",
                                                            copied
                                                                ? "text-green-400"
                                                                : "text-white/40 hover:text-white/80 hover:bg-white/5"
                                                        )}
                                                    >
                                                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                                                        {copied ? 'Copied' : 'Copy'}
                                                    </button>
                                                    <button
                                                        onClick={() => onRegenerate?.(pair.index + 1)}
                                                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-white/40 hover:text-white/80 hover:bg-white/5 transition-all"
                                                    >
                                                        <RotateCcw className="h-4 w-4" />
                                                        Regenerate
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </motion.div>
                ))}
                <div ref={bottomRef} />
            </div>

            {/* Floating Scroll Button */}
            <motion.button
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                    opacity: showScrollButton ? 1 : 0,
                    scale: showScrollButton ? 1 : 0.8,
                    pointerEvents: showScrollButton ? 'auto' : 'none'
                }}
                onClick={scrollToBottom}
                className="fixed bottom-32 right-8 z-[100] p-3 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-white shadow-lg hover:bg-white/20 transition-all"
            >
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                >
                    <path d="M12 5v14M19 12l-7 7-7-7" />
                </svg>
            </motion.button>
        </div>
    );
}

export default FullPageChat;
