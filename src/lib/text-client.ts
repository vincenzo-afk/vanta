// OpenRouter API Client for Text Generation
// Supports multiple models and smart model selection

export interface OpenRouterModel {
    id: string;
    name: string;
    description?: string;
    context_length: number;
    pricing: {
        prompt: string;
        completion: string;
    };
    top_provider?: {
        max_completion_tokens: number;
    };
}

export interface ChatMessage {
    role: "system" | "user" | "assistant";
    content: string;
}

export interface TextGenerationRequest {
    messages: ChatMessage[];
    model?: string;
    temperature?: number;
    max_tokens?: number;
    stream?: boolean;
}

export interface TextGenerationResponse {
    success: boolean;
    content: string;
    model: string;
    modelName: string;
    usage?: {
        prompt_tokens: number;
        completion_tokens: number;
        total_tokens: number;
    };
    error?: string;
}

// Model categories for smart selection
export const MODEL_CATEGORIES = {
    coding: [
        "deepseek/deepseek-coder",
        "meta-llama/codellama-70b-instruct",
        "google/gemma-2-9b-it:free",
    ],
    creative: [
        "meta-llama/llama-3.2-3b-instruct:free",
        "google/gemma-2-9b-it:free",
        "mistralai/mistral-7b-instruct:free",
    ],
    general: [
        "meta-llama/llama-3.2-3b-instruct:free",
        "google/gemma-2-9b-it:free",
        "mistralai/mistral-7b-instruct:free",
        "qwen/qwen-2-7b-instruct:free",
    ],
    analysis: [
        "google/gemma-2-9b-it:free",
        "meta-llama/llama-3.2-3b-instruct:free",
    ],
    conversation: [
        "meta-llama/llama-3.2-3b-instruct:free",
        "mistralai/mistral-7b-instruct:free",
        "google/gemma-2-9b-it:free",
    ],
};

// Default free models to use
export const FREE_MODELS = [
    { id: "meta-llama/llama-3.2-3b-instruct:free", name: "Llama 3.2 3B", category: "general" },
    { id: "google/gemma-2-9b-it:free", name: "Gemma 2 9B", category: "analysis" },
    { id: "mistralai/mistral-7b-instruct:free", name: "Mistral 7B", category: "conversation" },
    { id: "qwen/qwen-2-7b-instruct:free", name: "Qwen 2 7B", category: "general" },
    { id: "huggingfaceh4/zephyr-7b-beta:free", name: "Zephyr 7B", category: "creative" },
];

// Detect intent from user message
export function detectIntent(message: string): string {
    const lowerMessage = message.toLowerCase();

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
        lowerMessage.includes("algorithm")
    ) {
        return "coding";
    }

    // Creative patterns
    if (
        lowerMessage.includes("write") ||
        lowerMessage.includes("story") ||
        lowerMessage.includes("poem") ||
        lowerMessage.includes("creative") ||
        lowerMessage.includes("imagine") ||
        lowerMessage.includes("fiction")
    ) {
        return "creative";
    }

    // Analysis patterns
    if (
        lowerMessage.includes("analyze") ||
        lowerMessage.includes("explain") ||
        lowerMessage.includes("compare") ||
        lowerMessage.includes("difference") ||
        lowerMessage.includes("why") ||
        lowerMessage.includes("how does")
    ) {
        return "analysis";
    }

    // Image generation intent
    if (
        lowerMessage.includes("image") ||
        lowerMessage.includes("picture") ||
        lowerMessage.includes("draw") ||
        lowerMessage.includes("generate") ||
        lowerMessage.includes("create")
    ) {
        return "image";
    }

    // Video generation intent
    if (
        lowerMessage.includes("video") ||
        lowerMessage.includes("animate") ||
        lowerMessage.includes("animation")
    ) {
        return "video";
    }

    return "conversation";
}

// Select best model based on intent
export function selectBestModel(intent: string): { id: string; name: string } {
    const models = MODEL_CATEGORIES[intent as keyof typeof MODEL_CATEGORIES] || MODEL_CATEGORIES.general;
    const modelId = models[0];
    const modelInfo = FREE_MODELS.find(m => m.id === modelId) || { id: modelId, name: modelId.split("/")[1] || modelId };
    return { id: modelInfo.id, name: modelInfo.name };
}

// Fetch available models from OpenRouter
export async function fetchAvailableModels(apiKey: string): Promise<OpenRouterModel[]> {
    try {
        const response = await fetch("https://openrouter.ai/api/v1/models", {
            headers: {
                "Authorization": `Bearer ${apiKey}`,
            },
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch models: ${response.status}`);
        }

        const data = await response.json();

        // Filter to free models only
        const freeModels = data.data?.filter((model: OpenRouterModel) =>
            model.pricing?.prompt === "0" && model.pricing?.completion === "0"
        ) || [];

        return freeModels;
    } catch (error) {
        console.error("Error fetching models:", error);
        return [];
    }
}

// Generate text using OpenRouter
export async function generateText(
    apiKey: string,
    request: TextGenerationRequest
): Promise<TextGenerationResponse> {
    try {
        // Detect intent and select model if not specified
        const lastUserMessage = request.messages.filter(m => m.role === "user").pop();
        const intent = lastUserMessage ? detectIntent(lastUserMessage.content) : "general";
        const selectedModel = request.model || selectBestModel(intent).id;
        const modelName = FREE_MODELS.find(m => m.id === selectedModel)?.name ||
            selectedModel.split("/")[1]?.replace(/:free$/, "") ||
            selectedModel;

        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${apiKey}`,
                "Content-Type": "application/json",
                "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
                "X-Title": process.env.NEXT_PUBLIC_SITE_NAME || "Vanta",
            },
            body: JSON.stringify({
                model: selectedModel,
                messages: request.messages,
                temperature: request.temperature ?? 0.7,
                max_tokens: request.max_tokens ?? 2048,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error?.message || `API error: ${response.status}`);
        }

        const data = await response.json();

        return {
            success: true,
            content: data.choices?.[0]?.message?.content || "",
            model: selectedModel,
            modelName: modelName,
            usage: data.usage,
        };
    } catch (error) {
        return {
            success: false,
            content: "",
            model: request.model || "",
            modelName: "",
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}
