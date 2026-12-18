import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface GeneratedImage {
    id: string;
    url: string;
    prompt: string;
    model: string;
    modelName: string;
    provider: string;
    timestamp: number;
    width?: number;
    height?: number;
}

interface ImageGalleryState {
    images: GeneratedImage[];
    addImage: (image: Omit<GeneratedImage, 'id'>) => string;
    removeImage: (id: string) => void;
    clearAllImages: () => void;
    getRecentImages: (limit?: number) => GeneratedImage[];
}

// Generate unique ID for images
const generateImageId = (): string => {
    return `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

export const useImageGalleryStore = create<ImageGalleryState>()(
    persist(
        (set, get) => ({
            images: [],

            addImage: (image) => {
                const id = generateImageId();
                const newImage: GeneratedImage = {
                    ...image,
                    id,
                };

                set(state => ({
                    images: [newImage, ...state.images].slice(0, 30),
                }));

                return id;
            },

            removeImage: (id: string) => {
                set(state => ({
                    images: state.images.filter(img => img.id !== id),
                }));
            },

            clearAllImages: () => {
                set({ images: [] });
            },

            getRecentImages: (limit = 10) => {
                return get().images.slice(0, limit);
            },
        }),
        {
            name: 'vanta-image-gallery',
            partialize: (state) => ({
                // localStorage holds ~5 MB; keep only a few recent images that fit.
                images: state.images.filter(img => img.url.length < 1_200_000).slice(0, 6),
            }),
        }
    )
);
