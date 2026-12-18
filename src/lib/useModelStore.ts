import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ModelInfo {
    id: string;
    name: string;
    provider: string;
    providerName: string;
    description?: string;
    contextLength?: number;
    vision?: boolean;
    files?: boolean;
    reasoning?: boolean;
}

export const AUTO_MODEL_ID = 'vanta-auto';

interface ModelState {
    models: ModelInfo[];
    selectedModel: string;
    loading: boolean;
    loaded: boolean;
    configured: boolean;
    imageGeneration: boolean;
    error: string | null;
    setSelectedModel: (id: string) => void;
    fetchModels: () => Promise<void>;
}

export const useModelStore = create<ModelState>()(
    persist(
        (set, get) => ({
            models: [],
            selectedModel: AUTO_MODEL_ID,
            loading: false,
            loaded: false,
            configured: true,
            imageGeneration: false,
            error: null,
            setSelectedModel: (id) => set({ selectedModel: id }),
            fetchModels: async () => {
                if (get().loading) return;
                set({ loading: true, error: null });
                try {
                    const response = await fetch('/api/models');
                    if (!response.ok) throw new Error(`Could not load models (HTTP ${response.status})`);
                    const data = await response.json();
                    const models: ModelInfo[] = Array.isArray(data.models) ? data.models : [];
                    // If the saved model is no longer free/available, fall back to Auto.
                    const selected = models.some(m => m.id === get().selectedModel) ? get().selectedModel : AUTO_MODEL_ID;
                    set({
                        models,
                        selectedModel: selected,
                        configured: Boolean(data.configured),
                        imageGeneration: Boolean(data.imageGeneration),
                        loaded: true,
                    });
                } catch (error) {
                    set({ error: error instanceof Error ? error.message : 'Could not load models' });
                } finally {
                    set({ loading: false });
                }
            },
        }),
        { name: 'vanta-model', partialize: state => ({ selectedModel: state.selectedModel }) },
    ),
);
