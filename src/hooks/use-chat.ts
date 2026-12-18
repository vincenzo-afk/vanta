"use client";

import { useCallback, useRef, useState } from "react";
import { makeId, useChatHistoryStore, type ChatAttachment, type ChatMessage, type SearchSource } from "@/lib/useChatHistoryStore";
import { useModelStore } from "@/lib/useModelStore";
import { useVectorStore } from "@/lib/useVectorStore";
import { useImageGalleryStore } from "@/lib/useImageGalleryStore";
import { extractExplicitMemory, extractForgetRequest, splitMemoryTags } from "@/lib/memory";
import { prepareAttachment } from "@/lib/attachment-utils";
import type { ChatContent, ChatContentPart, ChatMessage as ApiMessage } from "@/lib/ai-types";

export interface SendModes {
    search?: boolean;
    think?: boolean;
    image?: boolean;
}

export interface PendingMessage extends ChatMessage {
    status?: string;
}

type StreamEvent =
    | { type: "meta"; model: string; modelName: string; provider: string }
    | { type: "reasoning"; text: string }
    | { type: "delta"; text: string }
    | { type: "fallback"; from: string; reason: string }
    | { type: "error"; message: string }
    | { type: "done" };

async function imagePreview(file: File): Promise<string | undefined> {
    if (!file.type.startsWith("image/") || file.size > 4 * 1024 * 1024) return undefined;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 320 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", 0.7);
    } catch {
        return undefined;
    }
}

const store = () => useChatHistoryStore.getState();

export function useChat() {
    const [pending, setPending] = useState<PendingMessage | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    // Rich attachment content lives only in memory for this page session (never in localStorage).
    const richContent = useRef(new Map<string, ChatContentPart[]>());

    const isBusy = pending !== null;

    const stop = useCallback(() => abortRef.current?.abort(), []);

    /** Runs the assistant turn for the conversation ending with `userMessage`. */
    const respond = useCallback(async (sessionId: string, userMessage: ChatMessage, history: ChatMessage[], modes: SendModes) => {
        const controller = new AbortController();
        abortRef.current = controller;
        const assistant: PendingMessage = { id: makeId("msg"), role: "assistant", content: "", timestamp: Date.now(), status: "Thinking…" };
        setPending(assistant);
        let current = assistant;
        const update = (patch: Partial<PendingMessage>) => {
            current = { ...current, ...patch };
            setPending(current);
        };
        const commit = (message: ChatMessage) => {
            const { status: _status, ...clean } = message as PendingMessage;
            void _status;
            store().appendMessage(sessionId, clean);
            setPending(null);
            abortRef.current = null;
        };

        const { settings, memories } = store();

        try {
            // --- Image generation ---
            if (modes.image) {
                update({ status: "Creating image…" });
                const response = await fetch("/api/image", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ prompt: userMessage.content }),
                    signal: controller.signal,
                });
                const result = await response.json();
                if (!result.success) throw new Error(result.error || "Image generation failed");
                useImageGalleryStore.getState().addImage({
                    url: result.url, prompt: userMessage.content, model: result.model, modelName: result.modelName,
                    provider: "huggingface", timestamp: Date.now(),
                });
                commit({ ...current, content: `Here's your image of “${userMessage.content}”.`, imageUrl: result.url, modelName: result.modelName });
                return;
            }

            // --- Context: web search, memories, documents and past chats ---
            const contextParts: string[] = [];
            let sources: SearchSource[] | undefined;
            if (modes.search) {
                update({ status: "Searching the web…" });
                try {
                    const response = await fetch("/api/search", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ query: userMessage.content }),
                        signal: controller.signal,
                    });
                    const result = await response.json();
                    if (result.success && result.summary) {
                        sources = (result.results ?? []).map((r: SearchSource) => ({ title: r.title, url: r.url }));
                        contextParts.push(`${result.summary}\n\nAnswer using these web results. Cite sources inline as markdown links. If the results don't answer the question, say so.`);
                    } else {
                        contextParts.push("Web search failed for this message. Tell the user you could not search the web, then answer from your own knowledge.");
                    }
                } catch (error) {
                    if (controller.signal.aborted) throw error;
                    contextParts.push("Web search failed for this message. Tell the user you could not search the web, then answer from your own knowledge.");
                }
            }

            const query = userMessage.content;
            const matches = query.trim() ? useVectorStore.getState().search(query, 8) : [];
            const docSnippets = matches.filter(m => m.sourceType === "document" && m.score > 0.15).slice(0, 4);
            if (docSnippets.length) {
                contextParts.push(`Relevant excerpts from files the user uploaded earlier:\n${docSnippets.map(m => `[${m.title}] ${m.content}`).join("\n\n")}`);
            }
            if (settings.historyEnabled) {
                const chatSnippets = matches
                    .filter(m => m.sourceType === "chat" && m.score > 0.25 && !m.sourceId.startsWith(`${sessionId}:`))
                    .slice(0, 3);
                if (chatSnippets.length) {
                    contextParts.push(`Possibly relevant excerpts from the user's earlier chats (use only if relevant):\n${chatSnippets.map(m => `[${m.title}] ${m.content}`).join("\n\n")}`);
                }
            }
            const memory = settings.memoryEnabled ? memories.map(m => `- ${m.content}`).join("\n") : "";

            // --- Conversation sent to the model ---
            const apiMessages: ApiMessage[] = [...history, userMessage]
                .filter(m => !m.error && (m.content.trim() || m.role === "user"))
                .map(m => {
                    const parts = richContent.current.get(m.id);
                    let content: ChatContent = m.content || (m.attachments?.length ? "Please look at the attached file." : "");
                    if (parts?.length) content = [{ type: "text", text: content as string }, ...parts];
                    else if (m.attachments?.length && m.role === "user") content = `${content}\n\n[Attached earlier: ${m.attachments.map(a => a.name).join(", ")}]`;
                    return { role: m.role, content };
                });

            update({ status: modes.think ? "Thinking deeply…" : "Thinking…", sources });
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: controller.signal,
                body: JSON.stringify({
                    messages: apiMessages,
                    model: useModelStore.getState().selectedModel,
                    think: modes.think,
                    context: contextParts.join("\n\n"),
                    memory,
                    memoryEnabled: settings.memoryEnabled,
                    profile: {
                        nickname: settings.nickname,
                        aboutYou: settings.moreAboutYou,
                        customInstructions: settings.customInstructions,
                        style: settings.baseStyle,
                    },
                }),
            });
            if (!response.ok || !response.body) {
                const data = await response.json().catch(() => ({}));
                throw new Error(data.error || `Request failed (HTTP ${response.status})`);
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = "";
            let raw = "";
            let reasoning = "";
            let errorMessage: string | null = null;
            let frame = 0;
            const flush = () => {
                frame = 0;
                update({ content: splitMemoryTags(raw, true).visible, reasoning: reasoning || undefined });
            };

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split("\n");
                buffer = lines.pop() ?? "";
                for (const line of lines) {
                    if (!line.trim()) continue;
                    const event = JSON.parse(line) as StreamEvent;
                    if (event.type === "meta") update({ modelName: event.modelName, provider: event.provider, status: undefined });
                    else if (event.type === "fallback") update({ status: `${event.from} is busy — trying another free model…` });
                    else if (event.type === "reasoning") reasoning += event.text;
                    else if (event.type === "delta") raw += event.text;
                    else if (event.type === "error") errorMessage = event.message;
                }
                // Batch token updates to one render per animation frame.
                if (!frame) frame = requestAnimationFrame(flush);
            }
            if (frame) cancelAnimationFrame(frame);

            const { visible, facts } = splitMemoryTags(raw);
            if (settings.memoryEnabled) facts.forEach(fact => store().addMemory(fact, "auto"));
            if (!visible.trim()) {
                commit({ ...current, content: errorMessage ?? "The model returned an empty answer. Try regenerating or pick another model.", error: true, reasoning: reasoning || undefined });
                return;
            }
            commit({ ...current, content: visible, reasoning: reasoning || undefined });

            // Index the exchange so later chats can recall it.
            useVectorStore.getState().replaceSource(
                "chat", `${sessionId}:${userMessage.id}`,
                store().sessions.find(s => s.id === sessionId)?.title ?? "Earlier chat",
                `User: ${userMessage.content}\nAssistant: ${visible.slice(0, 2000)}`,
            );
        } catch (error) {
            if (controller.signal.aborted) {
                // Keep whatever was generated before the user pressed stop.
                if (current.content.trim()) commit({ ...current, content: `${current.content}\n\n*— stopped*` });
                else { setPending(null); abortRef.current = null; }
                return;
            }
            commit({ ...current, content: error instanceof Error ? error.message : "Something went wrong. Please try again.", error: true });
        }
    }, []);

    const send = useCallback(async (text: string, files: File[] = [], modes: SendModes = {}) => {
        const content = text.trim();
        if ((!content && files.length === 0) || abortRef.current) return;
        const sessionId = store().ensureSession();
        const { settings } = store();

        // Memory commands
        if (settings.memoryEnabled) {
            const forget = extractForgetRequest(content);
            if (forget) {
                const needle = forget.toLowerCase();
                store().memories.filter(m => m.content.toLowerCase().includes(needle) || needle.includes(m.content.toLowerCase()))
                    .forEach(m => store().removeMemory(m.id));
            } else {
                const fact = extractExplicitMemory(content);
                if (fact) store().addMemory(fact, "explicit");
            }
        }

        // Attachments
        const id = makeId("msg");
        const attachments: ChatAttachment[] = await Promise.all(files.map(async file => ({
            name: file.name, type: file.type, size: file.size, preview: await imagePreview(file),
        })));
        const userMessage: ChatMessage = {
            id, role: "user", content, timestamp: Date.now(),
            attachments: attachments.length ? attachments : undefined,
            modes: modes.search || modes.think || modes.image ? modes : undefined,
        };
        const history = store().sessions.find(s => s.id === sessionId)?.messages ?? [];

        let attachmentError: string | null = null;
        if (files.length) {
            try {
                const parts = await Promise.all(files.slice(0, 4).map(prepareAttachment));
                richContent.current.set(id, parts);
                files.forEach((file, i) => {
                    const part = parts[i];
                    if (part?.type === "text") useVectorStore.getState().replaceSource("document", `upload:${file.name}:${file.size}`, file.name, part.text, file.type);
                });
            } catch (error) {
                attachmentError = error instanceof Error ? error.message : "I couldn't read that file.";
            }
        }

        store().appendMessage(sessionId, userMessage);
        if (attachmentError) {
            store().appendMessage(sessionId, { id: makeId("msg"), role: "assistant", content: attachmentError, timestamp: Date.now(), error: true });
            return;
        }
        await respond(sessionId, userMessage, history, modes);
    }, [respond]);

    /** Re-runs the last assistant answer. */
    const regenerate = useCallback(async () => {
        if (abortRef.current) return;
        const sessionId = store().currentSessionId;
        const session = store().sessions.find(s => s.id === sessionId);
        if (!session) return;
        const lastUserIndex = session.messages.map(m => m.role).lastIndexOf("user");
        if (lastUserIndex < 0) return;
        const userMessage = session.messages[lastUserIndex];
        store().setMessages(session.id, session.messages.slice(0, lastUserIndex + 1));
        await respond(session.id, userMessage, session.messages.slice(0, lastUserIndex), userMessage.modes ?? {});
    }, [respond]);

    /** Replaces a user message with new text and answers again from there. */
    const editMessage = useCallback(async (messageId: string, newText: string) => {
        if (abortRef.current || !newText.trim()) return;
        const sessionId = store().currentSessionId;
        const session = store().sessions.find(s => s.id === sessionId);
        if (!session) return;
        const index = session.messages.findIndex(m => m.id === messageId);
        if (index < 0) return;
        const edited: ChatMessage = { ...session.messages[index], content: newText.trim(), timestamp: Date.now() };
        const history = session.messages.slice(0, index);
        store().setMessages(session.id, [...history, edited]);
        await respond(session.id, edited, history, edited.modes ?? {});
    }, [respond]);

    return { pending, isBusy, send, stop, regenerate, editMessage };
}
