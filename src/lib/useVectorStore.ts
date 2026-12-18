import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
    makeVectorItems,
    searchVectorItems,
    type VectorIndexItem,
    type VectorSearchMatch,
    type VectorSourceType,
} from './vector-search';

interface VectorState {
    items: VectorIndexItem[];
    replaceSource: (sourceType: VectorSourceType, sourceId: string, title: string, text: string, mimeType?: string) => void;
    removeSource: (sourceType: VectorSourceType, sourceId: string) => void;
    /** Removes every source of a type whose id starts with the prefix. */
    removeSourcePrefix: (sourceType: VectorSourceType, prefix: string) => void;
    search: (query: string, limit?: number) => VectorSearchMatch[];
    clear: () => void;
}

const MAX_INDEX_ITEMS = 300;

export const useVectorStore = create<VectorState>()(
    persist(
        (set, get) => ({
            items: [],

            replaceSource: (sourceType, sourceId, title, text, mimeType) => {
                const nextItems = makeVectorItems(sourceType, sourceId, title, text, mimeType);
                set(state => ({
                    items: [
                        ...state.items.filter(item => !(item.sourceType === sourceType && item.sourceId === sourceId)),
                        ...nextItems,
                    ].slice(-MAX_INDEX_ITEMS),
                }));
            },

            removeSource: (sourceType, sourceId) => {
                set(state => ({
                    items: state.items.filter(item => !(item.sourceType === sourceType && item.sourceId === sourceId)),
                }));
            },

            removeSourcePrefix: (sourceType, prefix) => {
                set(state => ({
                    items: state.items.filter(item => !(item.sourceType === sourceType && item.sourceId.startsWith(prefix))),
                }));
            },

            search: (query, limit = 6) => searchVectorItems(get().items, query, limit),
            clear: () => set({ items: [] }),
        }),
        {
            name: 'vanta-vector-index',
            partialize: state => ({ items: state.items.slice(-MAX_INDEX_ITEMS) }),
        },
    ),
);
