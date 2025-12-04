"use client"

import { cn } from "@/lib/utils"
import { TextShimmer } from "./text-shimmer"

// Bouncing dots loader
function MessageLoading() {
    return (
        <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            className="text-foreground"
        >
            <circle cx="4" cy="12" r="2" fill="currentColor">
                <animate
                    id="spinner_qFRN"
                    begin="0;spinner_OcgL.end+0.25s"
                    attributeName="cy"
                    calcMode="spline"
                    dur="0.6s"
                    values="12;6;12"
                    keySplines=".33,.66,.66,1;.33,0,.66,.33"
                />
            </circle>
            <circle cx="12" cy="12" r="2" fill="currentColor">
                <animate
                    begin="spinner_qFRN.begin+0.1s"
                    attributeName="cy"
                    calcMode="spline"
                    dur="0.6s"
                    values="12;6;12"
                    keySplines=".33,.66,.66,1;.33,0,.66,.33"
                />
            </circle>
            <circle cx="20" cy="12" r="2" fill="currentColor">
                <animate
                    id="spinner_OcgL"
                    begin="spinner_qFRN.begin+0.2s"
                    attributeName="cy"
                    calcMode="spline"
                    dur="0.6s"
                    values="12;6;12"
                    keySplines=".33,.66,.66,1;.33,0,.66,.33"
                />
            </circle>
        </svg>
    );
}

// Shimmer text for code generation
interface CodeGeneratingProps {
    className?: string
}

function CodeGenerating({ className }: CodeGeneratingProps) {
    return (
        <div className={cn("flex items-center gap-2", className)}>
            <TextShimmer
                className="font-mono text-sm"
                duration={1.5}
            >
                Generating code...
            </TextShimmer>
        </div>
    )
}

// Shimmer text for thinking state
function ThinkingShimmer({ className }: { className?: string }) {
    return (
        <TextShimmer
            className={cn("font-medium text-sm", className)}
            duration={2}
        >
            Thinking deeply...
        </TextShimmer>
    )
}

// General loading shimmer
interface LoadingShimmerProps {
    text?: string
    className?: string
}

function LoadingShimmer({ text = "Processing...", className }: LoadingShimmerProps) {
    return (
        <TextShimmer
            className={cn("text-sm", className)}
            duration={1.5}
        >
            {text}
        </TextShimmer>
    )
}

export { MessageLoading, CodeGenerating, ThinkingShimmer, LoadingShimmer };
