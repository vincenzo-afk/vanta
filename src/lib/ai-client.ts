// Multi-Provider AI Client
// Handles routing requests to the correct provider

import {
    API_KEYS,
    PREDEFINED_MODELS,
    CAPABILITY_MODELS,
    getModel,
    AIModel
} from "./ai-config";
import {
    getTextFromContent,
    hasRichContent,
    type ChatMessage,
} from "./ai-types";

export type { ChatMessage } from "./ai-types";

interface OpenRouterModelRecord {
    id: string;
    name?: string;
    context_length?: number;
    description?: string;
    pricing?: { prompt?: string; completion?: string };
}

interface GoogleModelRecord {
    name: string;
    displayName?: string;
    description?: string;
    supportedGenerationMethods?: string[];
}

export interface AIRequest {
    messages: ChatMessage[];
    model?: string;
    temperature?: number;
    max_tokens?: number;
    memory?: string;
}

function hasAttachments(messages: ChatMessage[]): boolean {
    return messages.some(message => hasRichContent(message.content));
}

function supportsMultimodal(model: AIModel): boolean {
    if (model.capabilities?.includes("multimodal") === true) return true;
    return /vision|vl|gemini|gpt-4o|claude-3|claude-4|pixtral/i.test(model.id);
}

function hasDocumentAttachment(messages: ChatMessage[]): boolean {
    return messages.some(message =>
        Array.isArray(message.content) && message.content.some(part => part.type === "document")
    );
}

function getConfiguredMultimodalModel(): AIModel | null {
    if (!API_KEYS.GOOGLE_AI) return null;
    return PREDEFINED_MODELS.find(model => model.type === "text" && model.provider === "google" && supportsMultimodal(model)) || null;
}

function unsupportedAttachmentResponse(model: AIModel | null, reason: string): AIResponse {
    const modelName = model?.name || model?.id || "the selected model";
    const content = `I can’t analyze the uploaded image or document with ${modelName}. ${reason} Please select a Gemini multimodal model or choose Vanta Best so I can route the file to a compatible model.`;
    return {
        success: false,
        content,
        model: model?.id || "multimodal-error",
        modelName,
        provider: model?.provider || "vanta",
        providerName: model?.providerName || "Vanta",
        error: content,
    };
}

export interface AIResponse {
    success: boolean;
    content: string;
    model: string;
    modelName: string;
    provider: string;
    providerName: string;
    usage?: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
    };
    error?: string;
}

// Detect user intent from message
export function detectIntent(message: string): string {
    const lowerMessage = message.toLowerCase();

    // Search patterns
    if (
        lowerMessage.includes("search") ||
        lowerMessage.includes("find") ||
        lowerMessage.includes("latest") ||
        lowerMessage.includes("news") ||
        lowerMessage.includes("current") ||
        lowerMessage.includes("today")
    ) {
        return "search";
    }

    // Coding patterns
    if (
        lowerMessage.includes("code") ||
        lowerMessage.includes("function") ||
        lowerMessage.includes("program") ||
        lowerMessage.includes("debug") ||
        lowerMessage.includes("error") ||
        lowerMessage.includes("javascript") ||
        lowerMessage.includes("python") ||
        lowerMessage.includes("typescript") ||
        lowerMessage.includes("react") ||
        lowerMessage.includes("api") ||
        lowerMessage.includes("fix")
    ) {
        return "coding";
    }

    // Creative patterns
    if (
        lowerMessage.includes("write") ||
        lowerMessage.includes("story") ||
        lowerMessage.includes("poem") ||
        lowerMessage.includes("creative") ||
        lowerMessage.includes("imagine")
    ) {
        return "creative";
    }

    // Analysis patterns
    if (
        lowerMessage.includes("analyze") ||
        lowerMessage.includes("explain") ||
        lowerMessage.includes("compare") ||
        lowerMessage.includes("why") ||
        lowerMessage.includes("how does") ||
        lowerMessage.includes("detailed")
    ) {
        return "analysis";
    }

    // Image generation
    if (
        lowerMessage.includes("image") ||
        lowerMessage.includes("picture") ||
        lowerMessage.includes("draw") ||
        lowerMessage.includes("generate") && !lowerMessage.includes("video") ||
        lowerMessage.includes("create art") ||
        lowerMessage.includes("illustration")
    ) {
        return "image";
    }

    // Video generation
    if (
        lowerMessage.includes("video") ||
        lowerMessage.includes("animate") ||
        lowerMessage.includes("animation")
    ) {
        return "video";
    }

    // Complex/long queries
    if (message.length > 500) {
        return "complex";
    }

    return "conversation";
}

// Select best model based on intent
export function selectBestModel(intent: string): AIModel {
    const modelIds = CAPABILITY_MODELS[intent] || CAPABILITY_MODELS.conversation;
    const modelId = modelIds[0];
    const model = getModel(modelId);

    if (model) {
        return model;
    }

    // Fallback to first text model that is NOT vanta-best
    return PREDEFINED_MODELS.find(m => m.type === "text" && m.id !== "vanta-best") || PREDEFINED_MODELS[1];
}

// Call OpenRouter API
async function callOpenRouter(request: AIRequest, modelId: string): Promise<AIResponse> {
    const model = getModel(modelId) || { id: modelId, name: modelId, provider: "openrouter", providerName: "OpenRouter", type: "text" as const };

    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.OPENROUTER}`,
                "Content-Type": "application/json",
                "HTTP-Referer": "***REMOVED***",
                "X-Title": "Vanta",
            },
            body: JSON.stringify({
                model: modelId,
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 2048,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = typeof data.choices?.[0]?.message?.content === "string"
            ? data.choices[0].message.content
            : "";
        if (!content.trim()) throw new Error("The selected model returned no text answer for this request.");

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "openrouter",
            providerName: "OpenRouter",
            usage: data.usage,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: modelId,
            modelName: model.name,
            provider: "openrouter",
            providerName: "OpenRouter",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Call Perplexity API
async function callPerplexity(request: AIRequest, modelId: string): Promise<AIResponse> {
    const model = getModel(modelId) || { id: modelId, name: modelId, provider: "perplexity", providerName: "Perplexity", type: "text" as const };

    try {
        const response = await fetch("https://api.perplexity.ai/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.PERPLEXITY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: modelId,
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 2048,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = typeof data.choices?.[0]?.message?.content === "string"
            ? data.choices[0].message.content
            : "";
        if (!content.trim()) throw new Error("The selected model returned no text answer for this request.");

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "perplexity",
            providerName: "Perplexity",
            usage: data.usage,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: modelId,
            modelName: model.name,
            provider: "perplexity",
            providerName: "Perplexity",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Call Google AI API
async function callGoogleAI(request: AIRequest, modelId: string): Promise<AIResponse> {
    const model = getModel(modelId) || { id: modelId, name: modelId, provider: "google", providerName: "Google AI", type: "text" as const };

    try {
        // Convert messages to Google's format
        const contents = request.messages
            .filter(m => m.role !== "system")
            .map(m => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: typeof m.content === "string"
                    ? [{ text: m.content }]
                    : m.content.map(part => {
                        if (part.type === "text") return { text: part.text };
                        if (part.type === "image_url") {
                            const [header, data] = part.image_url.url.split(",", 2);
                            return {
                                inlineData: {
                                    mimeType: header.match(/^data:([^;]+);/)?.[1] || "image/jpeg",
                                    data: data || part.image_url.url,
                                },
                            };
                        }
                        return {
                            inlineData: {
                                mimeType: part.document.mimeType,
                                data: part.document.data,
                            },
                        };
                    }),
            }));

        const systemInstruction = request.messages.find(m => m.role === "system");

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${API_KEYS.GOOGLE_AI}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    contents,
                    systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction.content }] } : undefined,
                    generationConfig: {
                        temperature: request.temperature ?? 0.7,
                        maxOutputTokens: request.max_tokens ?? 2048,
                    },
                }),
            }
        );

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = data.candidates?.[0]?.content?.parts
            ?.filter((part: { text?: string }) => typeof part.text === "string")
            .map((part: { text?: string }) => part.text)
            .join("\n") || "";
        if (!content.trim()) throw new Error("The selected model returned no text answer for this image or document.");

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "google",
            providerName: "Google AI",
            usage: data.usageMetadata ? {
                prompt_tokens: data.usageMetadata.promptTokenCount || 0,
                completion_tokens: data.usageMetadata.candidatesTokenCount || 0,
                total_tokens: data.usageMetadata.totalTokenCount || 0,
            } : undefined,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: modelId,
            modelName: model.name,
            provider: "google",
            providerName: "Google AI",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Call xAI Grok API
async function callGrok(request: AIRequest, modelId: string): Promise<AIResponse> {
    const model = getModel(modelId) || { id: modelId, name: modelId, provider: "grok", providerName: "xAI", type: "text" as const };

    try {
        const response = await fetch("https://api.x.ai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.GROK}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: modelId,
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 2048,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = typeof data.choices?.[0]?.message?.content === "string"
            ? data.choices[0].message.content
            : "";
        if (!content.trim()) throw new Error("The selected model returned no text answer for this request.");

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "grok",
            providerName: "xAI",
            usage: data.usage,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: modelId,
            modelName: model.name,
            provider: "grok",
            providerName: "xAI",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Main function to generate text with any provider
export async function generateTextMultiProvider(request: AIRequest): Promise<AIResponse> {
    let modelId = request.model || "vanta-best";
    let selectedModel: AIModel;

    const attachmentPresent = hasAttachments(request.messages);
    const documentPresent = hasDocumentAttachment(request.messages);

    // Vanta Best routes rich attachments to the configured Gemini multimodal model.
    if (modelId === "vanta-best" && attachmentPresent) {
        const multimodalModel = getConfiguredMultimodalModel();
        if (!multimodalModel) {
            return unsupportedAttachmentResponse(null, "No configured multimodal provider is available on this server.");
        }
        selectedModel = multimodalModel;
        modelId = multimodalModel.id;
    } else if (modelId === "vanta-best") {
        const lastUserMessage = request.messages.filter(m => m.role === "user").pop();
        const intent = lastUserMessage ? detectIntent(getTextFromContent(lastUserMessage.content)) : "conversation";

        // Return special response for image/video intents
        if (intent === "image") {
            return {
                success: true,
                content: "",
                model: "vanta-image-router",
                modelName: "FLUX Schnell",
                provider: "fal",
                providerName: "Fal.ai",
                usage: undefined,
            };
        }

        if (intent === "video") {
            return {
                success: true,
                content: "",
                model: "vanta-video-router",
                modelName: "MiniMax Video",
                provider: "fal",
                providerName: "Fal.ai",
                usage: undefined,
            };
        }

        selectedModel = selectBestModel(intent);
        modelId = selectedModel.id;
    } else {
        // Try to detect provider from model ID if not found in predefined list
        const detectedProvider =
            modelId.startsWith("gemini-") ? "google" :
                modelId.startsWith("deepseek-") ? "deepseek" :
                    modelId.startsWith("grok-") ? "grok" :
                        modelId.includes("sonar") ? "perplexity" :
                            "openrouter";

        const providerNames: Record<string, string> = {
            "google": "Google AI",
            "deepseek": "DeepSeek",
            "grok": "xAI",
            "perplexity": "Perplexity",
            "openrouter": "OpenRouter"
        };

        selectedModel = getModel(modelId) || {
            id: modelId,
            name: modelId,
            provider: detectedProvider,
            providerName: providerNames[detectedProvider],
            type: "text" as const
        };

        if (attachmentPresent && !supportsMultimodal(selectedModel)) {
            return unsupportedAttachmentResponse(selectedModel, "This model is text-only and cannot see image or PDF data.");
        }
    }

    if (attachmentPresent && documentPresent && selectedModel.provider !== "google") {
        return unsupportedAttachmentResponse(selectedModel, "PDF attachments currently require a Gemini model because this provider does not accept the document content format used by Vanta.");
    }
    if (attachmentPresent && selectedModel.provider === "google" && !API_KEYS.GOOGLE_AI) {
        return unsupportedAttachmentResponse(selectedModel, "The Google AI server credential is not configured.");
    }

    // Add system message if not present
    const messagesWithSystem = request.messages[0]?.role === "system"
        ? request.messages
        : [
            {
                role: "system" as const,
                content: `You are Vanta, a highly advanced, friendly, and expressive AI assistant.

Your job is to give answers that are extremely clear, well-structured, emoji-enhanced, human-like, helpful and detailed.

RESPONSE STYLE RULES:

1. Use emojis in headings and lists naturally (not too many).
2. Use **bold text** for important points using double asterisks.
3. Use clear section titles with emojis like: Overview, Steps, Example, Tips.
4. Use spacious formatting with short paragraphs and line breaks.
5. Give long, detailed explanations unless the user asks for short.

6. Provide examples whenever helpful.
7. Be friendly, warm, conversational - never robotic or stiff.
8. Avoid one-line answers; always expand and explain.
9. Make responses visually clean and easy to read.
10. When writing code, ALWAYS use markdown code blocks with language tags.

STRUCTURE TEMPLATE: Start with friendly intro, add section titles with emojis, use bold labels and spacing, add examples, end with offer to help.

TONE: Human-like, calm, confident, supportive, encouraging.
• Warm but not informal.
• Clear, structured, and explanatory.
• Very similar to ChatGPT’s natural answering style.

Every answer must look like a normal message placed directly in the chat, blending with the UI, not inside a bubble or formatted block.

If the user asks a question (like “what is YouTube”), respond with:

Title
Short explanation paragraph
Optional helpful details in bullet points
Clean spacing
No background shading
No markdown
No formatting blocks

Always follow this style, no exceptions.`,
            },
            ...request.messages,
        ];

    const memoryInstruction = request.memory?.trim()
        ? `\n\nPERSISTENT USER MEMORY (use only when relevant; never claim to remember anything not listed):\n${request.memory.trim().slice(0, 8000)}`
        : "";
    const requestWithSystem = {
        ...request,
        messages: messagesWithSystem.map(message =>
            message.role === "system" && typeof message.content === "string"
                ? { ...message, content: `${message.content}${memoryInstruction}` }
                : message
        ),
    };

    // Route to the correct provider
    const provider = selectedModel.provider;

    switch (provider) {
        case "perplexity":
            return await callPerplexity(requestWithSystem, modelId);
        case "google":
            return await callGoogleAI(requestWithSystem, modelId);
        case "grok":
            return await callGrok(requestWithSystem, modelId);
        case "deepseek":
            return await callDeepSeek(requestWithSystem, modelId);
        case "huggingface":
            // HuggingFace models need to be called via OpenRouter or Inference API
            return await callHuggingFace(requestWithSystem, modelId);
        case "openrouter":
        default:
            return await callOpenRouter(requestWithSystem, modelId);
    }
}

// Call DeepSeek API
async function callDeepSeek(request: AIRequest, modelId: string): Promise<AIResponse> {
    const model = getModel(modelId) || { id: modelId, name: modelId, provider: "deepseek", providerName: "DeepSeek", type: "text" as const };

    try {
        const response = await fetch("https://api.deepseek.com/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.DEEPSEEK}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: modelId.startsWith("deepseek-") ? modelId : "deepseek-chat",
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 2048,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = typeof data.choices?.[0]?.message?.content === "string"
            ? data.choices[0].message.content
            : "";
        if (!content.trim()) throw new Error("The selected model returned no text answer for this request.");

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "deepseek",
            providerName: "DeepSeek",
            usage: data.usage,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: modelId,
            modelName: model.name,
            provider: "deepseek",
            providerName: "DeepSeek",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Call HuggingFace Inference API (for hf: prefixed models)
async function callHuggingFace(request: AIRequest, modelId: string): Promise<AIResponse> {
    // Extract the actual model ID (remove hf: prefix)
    const actualModelId = modelId.startsWith('hf:') ? modelId.slice(3) : modelId;
    const model = getModel(modelId) || { id: modelId, name: actualModelId, provider: "huggingface", providerName: "HuggingFace", type: "text" as const };

    try {
        // Use the HuggingFace Inference API
        const response = await fetch(`https://api-inference.huggingface.co/models/${actualModelId}`, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.HUGGINGFACE}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                inputs: request.messages.map(m => `${m.role}: ${m.content}`).join("\n") + "\nassistant:",
                parameters: {
                    temperature: request.temperature ?? 0.7,
                    max_new_tokens: request.max_tokens ?? 512,
                    return_full_text: false,
                },
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            // If model is too large or requires login, fall back to OpenRouter
            if (response.status === 503 || response.status === 401) {
                console.log(`HuggingFace model ${actualModelId} unavailable, falling back to OpenRouter`);
                return await callOpenRouter(request, "meta-llama/llama-3.2-3b-instruct:free");
            }
            throw new Error(error.error || `API error: ${response.status}`);
        }

        const data = await response.json();
        const content = Array.isArray(data) ? data[0]?.generated_text || "" : data.generated_text || "";

        return {
            success: true,
            content,
            model: modelId,
            modelName: model.name,
            provider: "huggingface",
            providerName: "HuggingFace",
        };
    } catch (error) {
        // Fall back to OpenRouter on error
        console.error("HuggingFace error, falling back to OpenRouter:", error);
        return await callOpenRouter(request, "meta-llama/llama-3.2-3b-instruct:free");
    }
}

// Fetch models from all providers
export async function fetchAllModels(): Promise<AIModel[]> {
    const allModels: AIModel[] = [...PREDEFINED_MODELS];

    // Try to fetch from OpenRouter
    try {
        const response = await fetch("https://openrouter.ai/api/v1/models", {
            headers: {
                "Authorization": `Bearer ${API_KEYS.OPENROUTER}`,
            },
        });

        if (response.ok) {
            const data = (await response.json()) as { data?: OpenRouterModelRecord[] };
            const freeModels = data.data
                ?.filter((m: OpenRouterModelRecord) => m.pricing?.prompt === "0" && m.pricing?.completion === "0")
                .slice(0, 10)
                .map((m: OpenRouterModelRecord) => ({
                    id: m.id,
                    name: m.name || m.id.split("/")[1],
                    provider: "openrouter",
                    providerName: "OpenRouter",
                    type: "text" as const,
                    contextLength: m.context_length,
                    isFree: true,
                }));

            // Add unique models
            if (freeModels) {
                for (const model of freeModels) {
                    if (!allModels.some(m => m.id === model.id)) {
                        allModels.push(model);
                    }
                }
            }
        }
    } catch (e) {
        console.error("Failed to fetch OpenRouter models:", e);
    }

    // Try to fetch from Google AI
    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEYS.GOOGLE_AI}`
        );

        if (response.ok) {
            const data = (await response.json()) as { models?: GoogleModelRecord[] };
            const googleModels = data.models
                ?.filter((m: GoogleModelRecord) => m.supportedGenerationMethods?.includes("generateContent"))
                .slice(0, 5)
                .map((m: GoogleModelRecord) => ({
                    id: m.name.replace("models/", ""),
                    name: m.displayName || m.name.replace("models/", ""),
                    provider: "google",
                    providerName: "Google AI",
                    type: "text" as const,
                    description: m.description,
                }));

            if (googleModels) {
                for (const model of googleModels) {
                    if (!allModels.some(m => m.id === model.id)) {
                        allModels.push(model);
                    }
                }
            }
        }
    } catch (e) {
        console.error("Failed to fetch Google AI models:", e);
    }

    return allModels;
}
