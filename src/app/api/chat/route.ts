import { NextRequest } from "next/server";
import { API_KEYS } from "@/lib/ai-config";
import { getTextFromContent, hasRichContent, isChatMessage, type ChatContent, type ChatMessage } from "@/lib/ai-types";
import { AUTO_MODEL_ID, getFreeModels, rankCandidates, type FreeModel } from "@/lib/free-models";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const MAX_ATTEMPTS = 4;
const MAX_HISTORY_CHARS = 60_000;

const STYLE_GUIDE: Record<string, string> = {
    Default: "Match the length of your answer to the question: short for simple questions, thorough for complex ones.",
    Concise: "Be concise. Lead with the answer and skip filler.",
    Detailed: "Give thorough, detailed explanations with examples.",
    Friendly: "Be warm, upbeat and conversational.",
    Professional: "Be precise, formal and professional.",
};

interface ChatRequestBody {
    messages: ChatMessage[];
    model?: string;
    think?: boolean;
    context?: string;
    memory?: string;
    profile?: { nickname?: string; aboutYou?: string; customInstructions?: string; style?: string };
    memoryEnabled?: boolean;
}

type Event =
    | { type: "meta"; model: string; modelName: string; provider: string }
    | { type: "reasoning"; text: string }
    | { type: "delta"; text: string }
    | { type: "fallback"; from: string; reason: string }
    | { type: "error"; message: string }
    | { type: "done" };

function buildSystemPrompt(body: ChatRequestBody): string {
    const p = body.profile ?? {};
    const today = new Date().toUTCString().slice(0, 16);
    const parts = [
        `You are Vanta, a helpful, honest and friendly AI assistant. Today is ${today}.`,
        "Format answers in GitHub-flavored Markdown: headings, lists and tables when they help readability, and fenced code blocks with a language tag for code. Do not overuse emojis.",
        "If you are unsure or lack information, say so instead of guessing.",
        STYLE_GUIDE[p.style ?? "Default"] ?? STYLE_GUIDE.Default,
    ];
    if (p.nickname?.trim()) parts.push(`The user's name is ${p.nickname.trim().slice(0, 80)}.`);
    if (p.aboutYou?.trim()) parts.push(`About the user: ${p.aboutYou.trim().slice(0, 2000)}`);
    if (p.customInstructions?.trim()) parts.push(`The user's custom instructions (follow them):\n${p.customInstructions.trim().slice(0, 4000)}`);
    if (body.memory?.trim()) {
        parts.push(`Things you remember about the user from earlier conversations. Use them only when relevant and never invent other memories:\n${body.memory.trim().slice(0, 8000)}`);
    }
    if (body.memoryEnabled) {
        parts.push("When the user tells you a lasting personal fact or preference worth remembering in future chats (their name, job, location, preferences, ongoing projects), add one line at the very end of your reply in exactly this form: <memory>short fact about the user in third person</memory>. Use it at most once per reply and never for trivial or temporary details.");
    }
    if (body.context?.trim()) parts.push(body.context.trim().slice(0, 30_000));
    return parts.join("\n\n");
}

/** Keep the most recent turns within a character budget, always keeping the last message. */
function trimHistory(messages: ChatMessage[]): ChatMessage[] {
    const size = (m: ChatMessage) => typeof m.content === "string" ? m.content.length : getTextFromContent(m.content).length + 2000;
    const kept: ChatMessage[] = [];
    let total = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
        total += size(messages[i]);
        if (kept.length > 0 && total > MAX_HISTORY_CHARS) break;
        kept.unshift(messages[i]);
    }
    // Rich attachments are only kept on the last user message to save tokens.
    return kept.map((m, i) => i === kept.length - 1 || !hasRichContent(m.content)
        ? m : { ...m, content: getTextFromContent(m.content) || "[attachment]" });
}

function toOpenAIContent(content: ChatContent) {
    if (typeof content === "string") return content;
    return content.map(part => part.type === "document"
        ? { type: "file", file: { filename: part.document.filename, file_data: `data:${part.document.mimeType};base64,${part.document.data}` } }
        : part);
}

function toGoogleParts(content: ChatContent) {
    if (typeof content === "string") return [{ text: content }];
    return content.map(part => {
        if (part.type === "text") return { text: part.text };
        if (part.type === "image_url") {
            const [header, data] = part.image_url.url.split(",", 2);
            return { inlineData: { mimeType: header.match(/^data:([^;]+);/)?.[1] ?? "image/jpeg", data } };
        }
        return { inlineData: { mimeType: part.document.mimeType, data: part.document.data } };
    });
}

/** Parse a server-sent-events body, yielding each `data:` payload. */
async function* sseData(body: ReadableStream<Uint8Array>, signal: AbortSignal) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
        while (!signal.aborted) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            let newline: number;
            while ((newline = buffer.indexOf("\n")) >= 0) {
                const line = buffer.slice(0, newline).trim();
                buffer = buffer.slice(newline + 1);
                if (line.startsWith("data:")) {
                    const payload = line.slice(5).trim();
                    if (payload && payload !== "[DONE]") yield payload;
                }
            }
        }
    } finally {
        reader.cancel().catch(() => undefined);
    }
}

type Chunk = { reasoning?: string; text?: string; error?: string };

async function openStream(model: FreeModel, system: string, messages: ChatMessage[], think: boolean, signal: AbortSignal)
    : Promise<{ ok: true; chunks: AsyncGenerator<Chunk> } | { ok: false; reason: string }> {
    let response: Response;
    try {
        if (model.provider === "google") {
            response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model.id}:streamGenerateContent?alt=sse`, {
                method: "POST",
                signal,
                headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEYS.GOOGLE_AI },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: system }] },
                    contents: messages.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: toGoogleParts(m.content) })),
                    generationConfig: {
                        temperature: 0.7,
                        ...(model.reasoning ? { thinkingConfig: { includeThoughts: think } } : {}),
                    },
                }),
            });
        } else {
            response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                method: "POST",
                signal,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${API_KEYS.OPENROUTER}`,
                    "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
                    "X-Title": "Vanta",
                },
                body: JSON.stringify({
                    model: model.id,
                    stream: true,
                    temperature: 0.7,
                    messages: [{ role: "system", content: system }, ...messages.map(m => ({ role: m.role, content: toOpenAIContent(m.content) }))],
                    ...(model.reasoning ? { reasoning: think ? { effort: "medium" } : { exclude: true } } : {}),
                }),
            });
        }
    } catch (error) {
        return { ok: false, reason: error instanceof Error ? error.message : "network error" };
    }

    if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => "");
        const message = detail.match(/"message"\s*:\s*"([^"]+)"/)?.[1];
        return { ok: false, reason: response.status === 429 ? "rate limited" : message || `HTTP ${response.status}` };
    }

    const body = response.body;
    async function* chunks(): AsyncGenerator<Chunk> {
        for await (const payload of sseData(body, signal)) {
            let json: Record<string, unknown>;
            try { json = JSON.parse(payload); } catch { continue; }
            if (model.provider === "google") {
                const parts = ((json.candidates as { content?: { parts?: { text?: string; thought?: boolean }[] } }[] | undefined)?.[0]?.content?.parts) ?? [];
                for (const part of parts) {
                    if (part.text) yield part.thought ? { reasoning: part.text } : { text: part.text };
                }
            } else {
                const err = json.error as { message?: string } | undefined;
                if (err) { yield { error: err.message ?? "provider error" }; return; }
                const delta = (json.choices as { delta?: { content?: string; reasoning?: string } }[] | undefined)?.[0]?.delta;
                if (delta?.reasoning) yield { reasoning: delta.reasoning };
                if (delta?.content) yield { text: delta.content };
            }
        }
    }
    return { ok: true, chunks: chunks() };
}

export async function POST(request: NextRequest) {
    let body: ChatRequestBody;
    try {
        body = await request.json();
    } catch {
        return Response.json({ error: "Invalid JSON" }, { status: 400 });
    }
    if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 200 || !body.messages.every(isChatMessage)) {
        return Response.json({ error: "A non-empty messages array is required." }, { status: 400 });
    }

    const messages = trimHistory(body.messages.filter(m => m.role !== "system"));
    const last = messages[messages.length - 1];
    const lastText = getTextFromContent(last.content);
    const parts = typeof last.content === "string" ? [] : last.content;
    const requirements = {
        vision: parts.some(p => p.type === "image_url"),
        files: parts.some(p => p.type === "document"),
        coding: /\b(code|function|bug|error|typescript|javascript|python|java|rust|sql|regex|api|compile|react)\b/i.test(lastText),
        reasoning: Boolean(body.think),
    };
    const system = buildSystemPrompt(body);
    const signal = request.signal;
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            const send = (event: Event) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
            try {
                const models = await getFreeModels();
                if (models.length === 0) {
                    send({ type: "error", message: "No free models are available. Add OPENROUTER_API_KEY and/or GOOGLE_AI_API_KEY to your environment." });
                    return;
                }
                const candidates = rankCandidates(models, requirements, body.model ?? AUTO_MODEL_ID);
                if (candidates.length === 0) {
                    send({ type: "error", message: requirements.files
                        ? "None of the free models can read this kind of file. Try an image or a text-based file instead."
                        : "None of the free models can read images right now." });
                    return;
                }

                let lastReason = "";
                for (const model of candidates.slice(0, MAX_ATTEMPTS)) {
                    if (signal.aborted) return;
                    const opened = await openStream(model, system, messages, Boolean(body.think), signal);
                    if (!opened.ok) {
                        lastReason = opened.reason;
                        send({ type: "fallback", from: model.name, reason: opened.reason });
                        continue;
                    }
                    let started = false;
                    let failed: string | null = null;
                    for await (const chunk of opened.chunks) {
                        if (chunk.error) { failed = chunk.error; break; }
                        if (!started) {
                            started = true;
                            send({ type: "meta", model: model.id, modelName: model.name, provider: model.providerName });
                        }
                        if (chunk.reasoning) send({ type: "reasoning", text: chunk.reasoning });
                        if (chunk.text) send({ type: "delta", text: chunk.text });
                    }
                    if (started && !failed) { send({ type: "done" }); return; }
                    if (started && failed) { send({ type: "error", message: failed }); return; }
                    lastReason = failed ?? "empty response";
                    send({ type: "fallback", from: model.name, reason: lastReason });
                }
                if (!signal.aborted) {
                    send({ type: "error", message: `All free models are busy right now (${lastReason}). Please try again in a minute.` });
                }
            } catch (error) {
                if (!signal.aborted) send({ type: "error", message: error instanceof Error ? error.message : "Unexpected error" });
            } finally {
                try { controller.close(); } catch { /* already closed */ }
            }
        },
    });

    return new Response(stream, {
        headers: {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            "X-Accel-Buffering": "no",
        },
    });
}
