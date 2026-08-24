import { NextResponse } from "next/server";
import { API_KEYS, AIModel } from "@/lib/ai-config";

interface ProviderModelRecord {
    id: string;
    name?: string;
    object?: string;
    description?: string;
    context_length?: number;
    inputTokenLimit?: number;
    displayName?: string;
    supportedGenerationMethods?: string[];
    pricing?: { prompt?: string; completion?: string };
}

interface ProviderModelResponse {
    data?: ProviderModelRecord[];
    models?: ProviderModelRecord[];
}

// Helper to fetch with timeout
async function fetchWithTimeout(url: string, options: RequestInit, timeout = 5000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal,
        });
        clearTimeout(id);
        return response;
    } catch (error) {
        clearTimeout(id);
        throw error;
    }
}

// Fetch OpenRouter Models
async function fetchOpenRouterModels(): Promise<AIModel[]> {
    if (!API_KEYS.OPENROUTER) return [];
    try {
        const response = await fetchWithTimeout("https://openrouter.ai/api/v1/models", {
            headers: {
                "Authorization": `Bearer ${API_KEYS.OPENROUTER}`,
                "HTTP-Referer": "***REMOVED***",
                "X-Title": "Vanta",
            }
        });

        if (!response.ok) return [];
        const data = (await response.json()) as ProviderModelResponse;

        return (data.data ?? []).map((m: ProviderModelRecord) => ({
            id: m.id,
            name: m.name ?? m.id,
            provider: "openrouter",
            providerName: "OpenRouter",
            type: "text",
            contextLength: m.context_length,
            isFree: m.pricing?.prompt === "0" && m.pricing?.completion === "0",
            description: m.description,
        }));
    } catch (error) {
        console.error("Error fetching OpenRouter models:", error);
        return [];
    }
}

// Fetch DeepSeek Models
async function fetchDeepSeekModels(): Promise<AIModel[]> {
    if (!API_KEYS.DEEPSEEK) return [];
    try {
        const response = await fetchWithTimeout("https://api.deepseek.com/models", {
            headers: {
                "Authorization": `Bearer ${API_KEYS.DEEPSEEK}`,
            }
        });

        if (!response.ok) return [];
        const data = (await response.json()) as ProviderModelResponse;

        return (data.data ?? []).map((m: ProviderModelRecord) => ({
            id: m.id,
            name: m.id.includes("coder") ? "DeepSeek Coder" : "DeepSeek Chat",
            provider: "deepseek",
            providerName: "DeepSeek",
            type: "text",
            contextLength: 32768, // Default for DeepSeek
            description: m.object === "model" ? "DeepSeek AI Model" : undefined,
        }));
    } catch (error) {
        console.error("Error fetching DeepSeek models:", error);
        return [];
    }
}

// Fetch Google AI Models
async function fetchGoogleModels(): Promise<AIModel[]> {
    if (!API_KEYS.GOOGLE_AI) return [];
    try {
        const response = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models?key=${API_KEYS.GOOGLE_AI}`, {
            method: "GET"
        });

        if (!response.ok) return [];
        const data = (await response.json()) as ProviderModelResponse;

        if (!data.models) return [];

        return data.models
            .filter((m: ProviderModelRecord) => m.name?.includes("gemini")) // Only want Gemini models
            .map((m: ProviderModelRecord) => {
                const id = (m.name ?? m.id).replace("models/", "");
                return {
                    id: id,
                    name: m.displayName || id,
                    provider: "google",
                    providerName: "Google AI",
                    type: "text",
                    contextLength: m.inputTokenLimit,
                    description: m.description,
                };
            });
    } catch (error) {
        console.error("Error fetching Google models:", error);
        return [];
    }
}

// Fetch Grok Models
async function fetchGrokModels(): Promise<AIModel[]> {
    if (!API_KEYS.GROK) return [];
    try {
        const response = await fetchWithTimeout("https://api.x.ai/v1/models", {
            headers: {
                "Authorization": `Bearer ${API_KEYS.GROK}`,
            }
        });

        if (!response.ok) return [];
        const data = (await response.json()) as ProviderModelResponse;

        return (data.data ?? []).map((m: ProviderModelRecord) => ({
            id: m.id,
            name: m.id.includes("grok-2") ? "Grok 2" : "Grok Beta",
            provider: "grok",
            providerName: "xAI",
            type: "text",
            contextLength: 128000,
            description: "xAI Grok Model",
        }));
    } catch (error) {
        console.error("Error fetching Grok models:", error);
        return [];
    }
}

// GET: Return all available models
export async function GET() {
    try {
        // Fetch all models in parallel
        const [openRouterModels, deepSeekModels, googleModels, grokModels] = await Promise.all([
            fetchOpenRouterModels(),
            fetchDeepSeekModels(),
            fetchGoogleModels(),
            fetchGrokModels(),
        ]);

        // Fal.ai and Perplexity models (Static for now as they don't have standard list endpoints)
        const staticModels: AIModel[] = [
            // Vanta Best
            {
                id: "vanta-best",
                name: "✨ Vanta Best",
                provider: "vanta",
                providerName: "Vanta",
                type: "text",
                description: "Automatically selects the best model for your task",
                isFree: true,
                capabilities: ["text", "coding", "analysis", "creative"],
            },
            // Perplexity
            {
                id: "llama-3.1-sonar-small-128k-online",
                name: "Sonar Small",
                provider: "perplexity",
                providerName: "Perplexity",
                type: "search",
                contextLength: 127072,
                description: "Real-time web search capability",
            },
            {
                id: "llama-3.1-sonar-large-128k-online",
                name: "Sonar Large",
                provider: "perplexity",
                providerName: "Perplexity",
                type: "search",
                contextLength: 127072,
                description: "Advanced search with deep analysis",
            },
            // Fal.ai
            {
                id: "fal-ai/flux/schnell",
                name: "FLUX Schnell",
                provider: "fal",
                providerName: "Fal.ai",
                type: "image",
                description: "Fast high-quality image generation",
            },
            {
                id: "fal-ai/flux-pro",
                name: "FLUX Pro",
                provider: "fal",
                providerName: "Fal.ai",
                type: "image",
                description: "Professional quality images",
            },
            {
                id: "fal-ai/minimax-video",
                name: "MiniMax Video",
                provider: "fal",
                providerName: "Fal.ai",
                type: "video",
                description: "AI video generation",
            },
        ];

        // Combine all models
        const allModels = [
            ...staticModels,
            ...deepSeekModels,
            ...googleModels,
            ...grokModels,
            ...openRouterModels,
        ];

        // Deduplicate by ID (keep first occurrence)
        const uniqueModels = Array.from(new Map(allModels.map(m => [m.id, m])).values());

        // Sort alphabetically, Vanta Best first
        const sortedModels = uniqueModels.sort((a, b) => {
            if (a.id === 'vanta-best') return -1;
            if (b.id === 'vanta-best') return 1;
            return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
        });

        // Count by type
        const textModels = sortedModels.filter(m => m.type === 'text');
        const imageModels = sortedModels.filter(m => m.type === 'image');
        const videoModels = sortedModels.filter(m => m.type === 'video');
        const searchModels = sortedModels.filter(m => m.type === 'search');

        return NextResponse.json({
            success: true,
            models: sortedModels,
            counts: {
                total: sortedModels.length,
                text: textModels.length,
                image: imageModels.length,
                video: videoModels.length,
                search: searchModels.length,
            },
            defaultModel: 'vanta-best',
        });
    } catch (error) {
        console.error('Error in models API:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch models' }, { status: 500 });
    }
}
