import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface InferJSON {
    core_thought: string;
    assumptions: string[];
    intentions: string[];
    knowledge_gaps: string[];
    emotional_state: string;
    confidence: number;
    timestamp?: number;
    query?: string;
}

export interface AIModel {
    id: string;
    name: string;
    provider: string;
    providerName: string;
    type: 'text' | 'image' | 'video' | 'search';
    description?: string;
    isFree?: boolean;
    capabilities?: string[];
    isAvailable?: boolean;
    lastError?: string;
}

interface ThinkingState {
    // Think Mode
    thinkMode: boolean;
    isThinking: boolean;
    currentThinking: InferJSON | null;
    thinkingHistory: InferJSON[];

    // Models
    models: AIModel[];
    selectedModel: string;
    selectedModelName: string;
    modelsLoading: boolean;

    // Rate limit tracking
    rateLimitedModels: Record<string, { until: number; error: string }>;

    // Actions - Think Mode
    setThinkMode: (enabled: boolean) => void;
    toggleThinkMode: () => void;
    setIsThinking: (thinking: boolean) => void;
    setCurrentThinking: (thinking: InferJSON | null) => void;
    addToHistory: (thinking: InferJSON) => void;
    clearThinking: () => void;
    clearHistory: () => void;

    // Actions - Models
    setModels: (models: AIModel[]) => void;
    setSelectedModel: (modelId: string, modelName: string) => void;
    setModelsLoading: (loading: boolean) => void;
    markModelRateLimited: (modelId: string, error: string, durationMs?: number) => void;
    isModelAvailable: (modelId: string) => boolean;
    getAvailableModels: () => AIModel[];
    selectBestAvailableModel: (intent: string) => AIModel | null;
}

export const useThinkingStore = create<ThinkingState>()(
    persist(
        (set, get) => ({
            // Initial state
            thinkMode: false,
            isThinking: false,
            currentThinking: null,
            thinkingHistory: [],

            models: [],
            selectedModel: 'vanta-best',
            selectedModelName: '✨ Vanta Best',
            modelsLoading: false,

            rateLimitedModels: {},

            // Think Mode Actions
            setThinkMode: (enabled) => set({ thinkMode: enabled }),
            toggleThinkMode: () => set((state) => ({ thinkMode: !state.thinkMode })),
            setIsThinking: (thinking) => set({ isThinking: thinking }),

            setCurrentThinking: (thinking) => set({
                currentThinking: thinking ? { ...thinking, timestamp: Date.now() } : null
            }),

            addToHistory: (thinking) => set((state) => ({
                thinkingHistory: [
                    { ...thinking, timestamp: Date.now() },
                    ...state.thinkingHistory.slice(0, 49) // Keep last 50
                ]
            })),

            clearThinking: () => set({ currentThinking: null }),
            clearHistory: () => set({ thinkingHistory: [] }),

            // Model Actions
            setModels: (models) => set({ models }),

            setSelectedModel: (modelId, modelName) => set({
                selectedModel: modelId,
                selectedModelName: modelName
            }),

            setModelsLoading: (loading) => set({ modelsLoading: loading }),

            markModelRateLimited: (modelId, error, durationMs = 60000) => set((state) => ({
                rateLimitedModels: {
                    ...state.rateLimitedModels,
                    [modelId]: {
                        until: Date.now() + durationMs,
                        error
                    }
                }
            })),

            isModelAvailable: (modelId) => {
                const state = get();
                const rateLimit = state.rateLimitedModels[modelId];
                if (!rateLimit) return true;
                if (Date.now() > rateLimit.until) {
                    // Rate limit expired, remove it
                    const rest = { ...state.rateLimitedModels };
                    delete rest[modelId];
                    set({ rateLimitedModels: rest });
                    return true;
                }
                return false;
            },

            getAvailableModels: () => {
                const state = get();
                return state.models.filter(m => state.isModelAvailable(m.id));
            },

            selectBestAvailableModel: (intent) => {
                const state = get();
                const availableModels = state.getAvailableModels();

                // Priority order based on intent
                const priorityByIntent: Record<string, string[]> = {
                    coding: ['google/gemma-2-9b-it:free', 'grok-2-1212', 'gemini-1.5-pro'],
                    creative: ['meta-llama/llama-3.2-3b-instruct:free', 'grok-beta'],
                    analysis: ['gemini-1.5-pro', 'llama-3.1-sonar-large-128k-online'],
                    search: ['llama-3.1-sonar-large-128k-online'],
                    conversation: ['meta-llama/llama-3.2-3b-instruct:free', 'gemini-1.5-flash'],
                };

                const priorities = priorityByIntent[intent] || priorityByIntent.conversation;

                for (const modelId of priorities) {
                    const model = availableModels.find(m => m.id === modelId);
                    if (model) return model;
                }

                // Fallback to any available model
                return availableModels.find(m => m.type === 'text') || null;
            },
        }),
        {
            name: 'vanta-thinking-store',
            partialize: (state) => ({
                thinkMode: state.thinkMode,
                thinkingHistory: state.thinkingHistory,
                selectedModel: state.selectedModel,
                selectedModelName: state.selectedModelName,
                rateLimitedModels: state.rateLimitedModels,
            }),
        }
    )
);
