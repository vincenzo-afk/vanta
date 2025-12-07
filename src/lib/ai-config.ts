// Multi-Provider AI Configuration
// This file contains all API configurations and model definitions

export interface AIProvider {
    id: string;
    name: string;
    apiKey: string;
    baseUrl: string;
    modelsEndpoint?: string;
    type: 'text' | 'image' | 'video' | 'search' | 'multi';
    supportsStreaming?: boolean;
}

export interface AIModel {
    id: string;
    name: string;
    provider: string;
    providerName: string;
    type: 'text' | 'image' | 'video' | 'search';
    contextLength?: number;
    description?: string;
    isFree?: boolean;
    capabilities?: string[];
}

// All API Keys
export const API_KEYS = {
    OPENROUTER: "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",
    FAL_AI: "8e700134-c5da-402b-904a-a1cd23c06a5a:c578c288d7f0636f80095874d0b8bf2b",
    PERPLEXITY: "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",
    CHATZ_AI: "ca05e4c381ec4b1a8a5da8bcaefb9580.Xj155qtC60dBm28R",
    GOOGLE_AI: "AIzaSyAQbkCETmo8Iu8uhHJc1k52-00CILJnM-I",
    RUNWAY: "key_ccb612cd78d86f6e5bce0013fdd4bf26411c36a8c94a007f63b48444d34d25e429e89148bb50ca2eeb7f6bb291e0fad92991ca2f446236113634d95d2f6edfed",
    INFIP: "infip-29bccda9",
    SERP_AI: "bd2f0c27a82de5b969dee90257a6da47186fc13708e4e8708731dbdcb0406cf2",
    GROK: "xai-7d1nC9wf3adVN95sea9PbHhHxsCHWbxtC8Ic1X9QgjKHG0qmfjZyh1g6dTFZJKPBGdKlNkTONr9bN3e4",
    HUGGINGFACE: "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",
    DEEPSEEK: "sk-af93d05bade147e489aadbdb43c9f9b3",
    // Utility API Keys
    IPGEOLOCATION: "3566b5ce58fc49e09e01f2d3a3456d95",
    ALPHAVANTAGE: "D4KCQCZI0NLPV3JP",
    NEWS_API: "2d6f38d7f2704ba896833aab20ff02f4",
    EXCHANGERATE: "a3fea27ddd7d9d52a0bdd181",
    PEXELS: "scDdFmvEltqHHF5Br7zLb28TKgZdRErV1QeQEGdSy4SDMp3cCeN4tmcu",
};

// Provider Configurations
export const PROVIDERS: AIProvider[] = [
    {
        id: "openrouter",
        name: "OpenRouter",
        apiKey: API_KEYS.OPENROUTER,
        baseUrl: "https://openrouter.ai/api/v1",
        modelsEndpoint: "/models",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "perplexity",
        name: "Perplexity",
        apiKey: API_KEYS.PERPLEXITY,
        baseUrl: "https://api.perplexity.ai",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "google",
        name: "Google AI",
        apiKey: API_KEYS.GOOGLE_AI,
        baseUrl: "https://generativelanguage.googleapis.com/v1beta",
        modelsEndpoint: "/models",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "grok",
        name: "xAI Grok",
        apiKey: API_KEYS.GROK,
        baseUrl: "https://api.x.ai/v1",
        modelsEndpoint: "/models",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "chatz",
        name: "ChatZ AI",
        apiKey: API_KEYS.CHATZ_AI,
        baseUrl: "https://api.chatz.ai/v1",
        modelsEndpoint: "/models",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "deepseek",
        name: "DeepSeek",
        apiKey: API_KEYS.DEEPSEEK,
        baseUrl: "https://api.deepseek.com",
        modelsEndpoint: "/models",
        type: "text",
        supportsStreaming: true,
    },
    {
        id: "fal",
        name: "Fal.ai",
        apiKey: API_KEYS.FAL_AI,
        baseUrl: "https://fal.run",
        type: "multi",
    },
    {
        id: "runway",
        name: "Runway",
        apiKey: API_KEYS.RUNWAY,
        baseUrl: "https://api.runwayml.com/v1",
        type: "video",
    },
    {
        id: "serp",
        name: "Serp AI",
        apiKey: API_KEYS.SERP_AI,
        baseUrl: "https://serpapi.com",
        type: "search",
    },
];

// Pre-defined models for each provider
export const PREDEFINED_MODELS: AIModel[] = [
    // Special Vanta Best Model
    {
        id: "vanta-best",
        name: "✨ Vanta Best (Auto-Select)",
        provider: "vanta",
        providerName: "Vanta",
        type: "text",
        description: "Automatically selects the best model for your task",
        capabilities: ["text", "coding", "analysis", "creative", "image", "video"],
    },
    {
        id: "vanta-imagent",
        name: "🎨 Vanta Imagent",
        provider: "huggingface",
        providerName: "Vanta AI",
        type: "image",
        description: "High-quality AI image generation powered by Z-Image-Turbo",
        capabilities: ["image", "creative"],
    },

    // OpenRouter Models
    {
        id: "meta-llama/llama-3.2-3b-instruct:free",
        name: "Llama 3.2 3B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 131072,
        isFree: true,
        capabilities: ["conversation", "general"],
    },
    {
        id: "google/gemma-2-9b-it:free",
        name: "Gemma 2 9B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 8192,
        isFree: true,
        capabilities: ["analysis", "coding"],
    },
    {
        id: "mistralai/mistral-7b-instruct:free",
        name: "Mistral 7B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 32768,
        isFree: true,
        capabilities: ["conversation", "coding"],
    },
    {
        id: "qwen/qwen-2-7b-instruct:free",
        name: "Qwen 2 7B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 32768,
        isFree: true,
        capabilities: ["general", "multilingual"],
    },
    {
        id: "huggingfaceh4/zephyr-7b-beta:free",
        name: "Zephyr 7B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 16384,
        isFree: true,
        capabilities: ["creative", "conversation"],
    },
    {
        id: "openchat/openchat-7b:free",
        name: "OpenChat 7B",
        provider: "openrouter",
        providerName: "OpenRouter",
        type: "text",
        contextLength: 8192,
        isFree: true,
        capabilities: ["conversation"],
    },

    // Perplexity Models
    {
        id: "llama-3.1-sonar-small-128k-online",
        name: "Sonar Small (Online)",
        provider: "perplexity",
        providerName: "Perplexity",
        type: "text",
        contextLength: 127072,
        capabilities: ["search", "realtime", "conversation"],
    },
    {
        id: "llama-3.1-sonar-large-128k-online",
        name: "Sonar Large (Online)",
        provider: "perplexity",
        providerName: "Perplexity",
        type: "text",
        contextLength: 127072,
        capabilities: ["search", "realtime", "analysis"],
    },
    {
        id: "llama-3.1-sonar-huge-128k-online",
        name: "Sonar Huge (Online)",
        provider: "perplexity",
        providerName: "Perplexity",
        type: "text",
        contextLength: 127072,
        capabilities: ["search", "realtime", "complex"],
    },

    // Google AI Models
    {
        id: "gemini-1.5-flash",
        name: "Gemini 1.5 Flash",
        provider: "google",
        providerName: "Google AI",
        type: "text",
        contextLength: 1000000,
        capabilities: ["fast", "multimodal", "general"],
    },
    {
        id: "gemini-1.5-pro",
        name: "Gemini 1.5 Pro",
        provider: "google",
        providerName: "Google AI",
        type: "text",
        contextLength: 2000000,
        capabilities: ["complex", "multimodal", "analysis"],
    },
    {
        id: "gemini-2.0-flash-exp",
        name: "Gemini 2.0 Flash",
        provider: "google",
        providerName: "Google AI",
        type: "text",
        contextLength: 1000000,
        capabilities: ["fast", "latest", "multimodal"],
    },

    // Grok Models
    {
        id: "grok-beta",
        name: "Grok Beta",
        provider: "grok",
        providerName: "xAI",
        type: "text",
        contextLength: 131072,
        capabilities: ["conversation", "realtime", "witty"],
    },
    {
        id: "grok-2-1212",
        name: "Grok 2",
        provider: "grok",
        providerName: "xAI",
        type: "text",
        contextLength: 131072,
        capabilities: ["analysis", "coding", "complex"],
    },

    // Fal.ai Image Models
    {
        id: "fal-ai/flux/schnell",
        name: "FLUX Schnell",
        provider: "fal",
        providerName: "Fal.ai",
        type: "image",
        description: "Fast, high-quality image generation",
        capabilities: ["fast", "quality"],
    },
    {
        id: "fal-ai/flux/dev",
        name: "FLUX Dev",
        provider: "fal",
        providerName: "Fal.ai",
        type: "image",
        description: "Highest quality images",
        capabilities: ["quality", "detailed"],
    },
    {
        id: "fal-ai/flux-pro",
        name: "FLUX Pro",
        provider: "fal",
        providerName: "Fal.ai",
        type: "image",
        description: "Professional quality",
        capabilities: ["professional", "quality"],
    },
    {
        id: "fal-ai/stable-diffusion-v3-medium",
        name: "Stable Diffusion 3",
        provider: "fal",
        providerName: "Fal.ai",
        type: "image",
        capabilities: ["versatile", "artistic"],
    },

    // Fal.ai Video Models
    {
        id: "fal-ai/minimax-video/image-to-video",
        name: "MiniMax Video",
        provider: "fal",
        providerName: "Fal.ai",
        type: "video",
        description: "High quality image-to-video",
        capabilities: ["quality", "smooth"],
    },
    {
        id: "fal-ai/runway-gen3",
        name: "Runway Gen-3",
        provider: "fal",
        providerName: "Fal.ai",
        type: "video",
        capabilities: ["cinematic", "quality"],
    },

    // Runway Models
    {
        id: "gen-3-alpha",
        name: "Gen-3 Alpha",
        provider: "runway",
        providerName: "Runway",
        type: "video",
        description: "Latest Runway video model",
        capabilities: ["cinematic", "realistic"],
    },
];

// Model capabilities mapping for Vanta Best selection
export const CAPABILITY_MODELS: Record<string, string[]> = {
    coding: [
        "google/gemma-2-9b-it:free",
        "grok-2-1212",
        "gemini-1.5-pro",
        "mistralai/mistral-7b-instruct:free",
    ],
    creative: [
        "huggingfaceh4/zephyr-7b-beta:free",
        "meta-llama/llama-3.2-3b-instruct:free",
        "grok-beta",
    ],
    analysis: [
        "gemini-1.5-pro",
        "llama-3.1-sonar-large-128k-online",
        "google/gemma-2-9b-it:free",
        "grok-2-1212",
    ],
    search: [
        "llama-3.1-sonar-large-128k-online",
        "llama-3.1-sonar-huge-128k-online",
    ],
    conversation: [
        "meta-llama/llama-3.2-3b-instruct:free",
        "gemini-1.5-flash",
        "grok-beta",
        "openchat/openchat-7b:free",
    ],
    image: [
        "fal-ai/flux/schnell",
        "fal-ai/flux/dev",
        "fal-ai/flux-pro",
    ],
    video: [
        "fal-ai/minimax-video/image-to-video",
        "fal-ai/runway-gen3",
        "gen-3-alpha",
    ],
    fast: [
        "gemini-1.5-flash",
        "gemini-2.0-flash-exp",
        "meta-llama/llama-3.2-3b-instruct:free",
    ],
    complex: [
        "gemini-1.5-pro",
        "llama-3.1-sonar-huge-128k-online",
        "grok-2-1212",
    ],
};

// Get provider by ID
export function getProvider(providerId: string): AIProvider | undefined {
    return PROVIDERS.find(p => p.id === providerId);
}

// Get model by ID
export function getModel(modelId: string): AIModel | undefined {
    return PREDEFINED_MODELS.find(m => m.id === modelId);
}

// Get models by provider
export function getModelsByProvider(providerId: string): AIModel[] {
    return PREDEFINED_MODELS.filter(m => m.provider === providerId);
}

// Get models by type
export function getModelsByType(type: 'text' | 'image' | 'video' | 'search'): AIModel[] {
    return PREDEFINED_MODELS.filter(m => m.type === type);
}
