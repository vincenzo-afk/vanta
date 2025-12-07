"use client";

import React, { useEffect, useRef } from 'react';
import { BrainCircuit } from 'lucide-react';

interface ThinkingLogProps {
    thought: string;
}

const GeminiThinkingLog: React.FC<ThinkingLogProps> = ({ thought }) => {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (containerRef.current) {
            containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
    }, [thought]);

    if (!thought) return null;

    return (
        <div className="w-full max-w-2xl mt-4">
            <div className="flex items-center gap-2 mb-2 text-purple-400">
                <BrainCircuit size={16} className="animate-pulse" />
                <span className="text-xs font-mono uppercase tracking-widest">Internal Process</span>
            </div>
            <div
                ref={containerRef}
                className="w-full h-32 bg-slate-900/50 border border-slate-800 rounded-lg p-4 font-mono text-sm text-purple-200/80 overflow-y-auto shadow-inner"
            >
                <div className="whitespace-pre-wrap">{thought}</div>
                <div className="animate-pulse inline-block w-2 h-4 bg-purple-500/50 ml-1 align-middle"></div>
            </div>
        </div>
    );
};

export default GeminiThinkingLog;
