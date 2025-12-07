import React, { useEffect, useRef } from 'react';

interface ThinkingLogProps {
  thought: string;
}

const ThinkingLog: React.FC<ThinkingLogProps> = ({ thought }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [thought]);

  if (!thought) return null;

  return (
    <div className="w-full max-w-2xl mt-4 p-4 bg-slate-900/50 rounded-lg border border-slate-800 backdrop-blur-sm">
        <div className="flex items-center gap-2 mb-2">
            <div className="w-2 h-2 bg-cyan-500 rounded-full animate-pulse"></div>
            <span className="text-xs font-mono text-cyan-500 uppercase tracking-widest">Neural Process</span>
        </div>
        <div 
            ref={containerRef}
            className="text-sm font-mono text-slate-400 max-h-[100px] overflow-y-auto whitespace-pre-wrap leading-relaxed"
        >
            {/* Simple typewriter effect or just raw text */}
            {thought}
        </div>
    </div>
  );
};

export default ThinkingLog;
