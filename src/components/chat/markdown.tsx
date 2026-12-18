"use client";

import { memo, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { PrismAsyncLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label = "Copy", className = "" }: { text: string; label?: string; className?: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <button
            type="button"
            onClick={async () => {
                try {
                    await navigator.clipboard.writeText(text);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                } catch { /* clipboard blocked */ }
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-neutral-400 transition-colors hover:bg-white/10 hover:text-white ${className}`}
            aria-label={copied ? "Copied" : label}
            title={copied ? "Copied" : label}
        >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {label && <span>{copied ? "Copied" : label}</span>}
        </button>
    );
}

function CodeBlock({ language, code }: { language: string; code: string }) {
    return (
        <div className="group my-4 overflow-hidden rounded-xl border border-white/10 bg-[#1e1e1e]">
            <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3 py-1.5">
                <span className="font-mono text-xs text-neutral-400">{language || "text"}</span>
                <CopyButton text={code} label="Copy code" />
            </div>
            <SyntaxHighlighter
                language={language || "text"}
                style={oneDark}
                customStyle={{ margin: 0, padding: "1rem", background: "transparent", fontSize: "0.85rem" }}
                codeTagProps={{ style: { fontFamily: "var(--font-geist-mono), ui-monospace, monospace" } }}
                wrapLongLines={false}
            >
                {code}
            </SyntaxHighlighter>
        </div>
    );
}

const components: Components = {
    code({ className, children, ...props }) {
        const match = /language-([\w+-]+)/.exec(className || "");
        const code = String(children ?? "").replace(/\n$/, "");
        if (match || code.includes("\n")) return <CodeBlock language={match?.[1] ?? ""} code={code} />;
        return <code className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[0.85em] text-pink-200" {...props}>{children}</code>;
    },
    pre({ children }) {
        return <>{children}</>;
    },
    a({ href, children }) {
        return <a href={href} target="_blank" rel="noopener noreferrer" className="text-violet-300 underline decoration-violet-300/40 underline-offset-2 hover:decoration-violet-300">{children}</a>;
    },
    table({ children }) {
        return <div className="my-4 overflow-x-auto rounded-xl border border-white/10"><table className="w-full text-sm">{children}</table></div>;
    },
    th({ children }) {
        return <th className="border-b border-white/10 bg-white/5 px-3 py-2 text-left font-semibold">{children}</th>;
    },
    td({ children }) {
        return <td className="border-b border-white/5 px-3 py-2 align-top">{children}</td>;
    },
};

export const Markdown = memo(function Markdown({ content }: { content: string }) {
    return (
        <div className="prose-chat">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {content}
            </ReactMarkdown>
        </div>
    );
});
