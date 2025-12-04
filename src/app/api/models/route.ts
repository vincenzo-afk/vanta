import { NextResponse } from "next/server";
import { PREDEFINED_MODELS, PROVIDERS, API_KEYS, AIModel } from "@/lib/ai-config";

interface HuggingFaceModel {
    id: string;
    modelId: string;
    author: string;
    sha: string;
    lastModified: string;
    private: boolean;
    disabled: boolean;
    gated: boolean | string;
    downloads: number;
    likes: number;
    tags: string[];
    pipeline_tag?: string;
}

// Fetch free public models from HuggingFace
async function fetchHuggingFaceModels(): Promise<AIModel[]> {
    const models: AIModel[] = [];

    try {
        // Fetch text generation models
        const textResponse = await fetch(
            'https://huggingface.co/api/models?pipeline_tag=text-generation&filter=text-generation&sort=downloads&direction=-1&limit=20',
            {
                headers: {
                    'Authorization': `Bearer ${API_KEYS.HUGGINGFACE}`,
                },
            }
        );

        if (textResponse.ok) {
            const textModels: HuggingFaceModel[] = await textResponse.json();

            for (const model of textModels) {
                // Only include free, non-gated models
                if (!model.private && model.gated === false) {
                    models.push({
                        id: `hf:${model.modelId}`,
                        name: model.modelId.split('/').pop() || model.modelId,
                        provider: 'huggingface',
                        providerName: 'HuggingFace',
                        type: 'text',
                        description: `${model.downloads.toLocaleString()} downloads • ${model.likes} likes`,
                        isFree: true,
                        capabilities: model.tags?.slice(0, 3) || [],
                    });
                }
            }
        }

        // Fetch text-to-image models
        const imageResponse = await fetch(
            'https://huggingface.co/api/models?pipeline_tag=text-to-image&filter=text-to-image&sort=downloads&direction=-1&limit=15',
            {
                headers: {
                    'Authorization': `Bearer ${API_KEYS.HUGGINGFACE}`,
                },
            }
        );

        if (imageResponse.ok) {
            const imageModels: HuggingFaceModel[] = await imageResponse.json();

            for (const model of imageModels) {
                if (!model.private && model.gated === false) {
                    models.push({
                        id: `hf:${model.modelId}`,
                        name: model.modelId.split('/').pop() || model.modelId,
                        provider: 'huggingface',
                        providerName: 'HuggingFace',
                        type: 'image',
                        description: `${model.downloads.toLocaleString()} downloads • ${model.likes} likes`,
                        isFree: true,
                        capabilities: model.tags?.slice(0, 3) || [],
                    });
                }
            }
        }

        // Fetch text-to-video models
        const videoResponse = await fetch(
            'https://huggingface.co/api/models?pipeline_tag=text-to-video&filter=text-to-video&sort=downloads&direction=-1&limit=10',
            {
                headers: {
                    'Authorization': `Bearer ${API_KEYS.HUGGINGFACE}`,
                },
            }
        );

        if (videoResponse.ok) {
            const videoModels: HuggingFaceModel[] = await videoResponse.json();

            for (const model of videoModels) {
                if (!model.private && model.gated === false) {
                    models.push({
                        id: `hf:${model.modelId}`,
                        name: model.modelId.split('/').pop() || model.modelId,
                        provider: 'huggingface',
                        providerName: 'HuggingFace',
                        type: 'video',
                        description: `${model.downloads.toLocaleString()} downloads • ${model.likes} likes`,
                        isFree: true,
                        capabilities: model.tags?.slice(0, 3) || [],
                    });
                }
            }
        }

        // Fetch conversational models
        const chatResponse = await fetch(
            'https://huggingface.co/api/models?pipeline_tag=conversational&filter=conversational&sort=downloads&direction=-1&limit=10',
            {
                headers: {
                    'Authorization': `Bearer ${API_KEYS.HUGGINGFACE}`,
                },
            }
        );

        if (chatResponse.ok) {
            const chatModels: HuggingFaceModel[] = await chatResponse.json();

            for (const model of chatModels) {
                if (!model.private && model.gated === false) {
                    // Avoid duplicates from text-generation
                    if (!models.some(m => m.id === `hf:${model.modelId}`)) {
                        models.push({
                            id: `hf:${model.modelId}`,
                            name: model.modelId.split('/').pop() || model.modelId,
                            provider: 'huggingface',
                            providerName: 'HuggingFace',
                            type: 'text',
                            description: `${model.downloads.toLocaleString()} downloads • ${model.likes} likes`,
                            isFree: true,
                            capabilities: ['conversational', ...(model.tags?.slice(0, 2) || [])],
                        });
                    }
                }
            }
        }

    } catch (error) {
        console.error('Error fetching HuggingFace models:', error);
    }

    return models;
}

// Fetch OpenRouter free models
async function fetchOpenRouterModels(): Promise<AIModel[]> {
    const models: AIModel[] = [];

    try {
        const response = await fetch('https://openrouter.ai/api/v1/models', {
            headers: {
                'Authorization': `Bearer ${API_KEYS.OPENROUTER}`,
            },
        });

        if (response.ok) {
            const data = await response.json();
            const freeModels = data.data
                ?.filter((m: any) => m.pricing?.prompt === '0' && m.pricing?.completion === '0')
                .slice(0, 15);

            for (const model of freeModels || []) {
                if (!PREDEFINED_MODELS.some(p => p.id === model.id)) {
                    models.push({
                        id: model.id,
                        name: model.name || model.id.split('/').pop(),
                        provider: 'openrouter',
                        providerName: 'OpenRouter',
                        type: 'text',
                        contextLength: model.context_length,
                        isFree: true,
                        description: `Context: ${model.context_length?.toLocaleString() || 'N/A'} tokens`,
                    });
                }
            }
        }
    } catch (error) {
        console.error('Error fetching OpenRouter models:', error);
    }

    return models;
}

// GET: Fetch all available models from all providers
export async function GET() {
    try {
        // Fetch models from all sources in parallel
        const [huggingFaceModels, openRouterModels] = await Promise.all([
            fetchHuggingFaceModels(),
            fetchOpenRouterModels(),
        ]);

        // Combine all models
        const allModels = [
            ...PREDEFINED_MODELS,
            ...openRouterModels,
            ...huggingFaceModels,
        ];

        // Sort models alphabetically by name, but keep Vanta Best at top
        const sortedModels = allModels.sort((a, b) => {
            // Vanta Best always first
            if (a.id === 'vanta-best') return -1;
            if (b.id === 'vanta-best') return 1;
            // Then sort alphabetically by name
            return a.name.localeCompare(b.name);
        });

        // Group models by type
        const textModels = sortedModels.filter(m => m.type === 'text');
        const imageModels = sortedModels.filter(m => m.type === 'image');
        const videoModels = sortedModels.filter(m => m.type === 'video');

        // Group by provider (sorted)
        const byProvider: Record<string, typeof sortedModels> = {};
        for (const model of sortedModels) {
            if (!byProvider[model.provider]) {
                byProvider[model.provider] = [];
            }
            byProvider[model.provider].push(model);
        }

        // Sort providers alphabetically
        const sortedProviders = Object.keys(byProvider).sort();
        const sortedByProvider: Record<string, typeof sortedModels> = {};
        for (const provider of sortedProviders) {
            sortedByProvider[provider] = byProvider[provider];
        }

        return NextResponse.json({
            success: true,
            models: sortedModels.map(m => ({
                id: m.id,
                name: m.name,
                provider: m.provider,
                providerName: m.providerName,
                type: m.type,
                description: m.description,
                isFree: m.isFree,
                capabilities: m.capabilities,
                contextLength: m.contextLength,
            })),
            providers: [
                ...PROVIDERS.map(p => ({
                    id: p.id,
                    name: p.name,
                    type: p.type,
                })),
                {
                    id: 'huggingface',
                    name: 'HuggingFace',
                    type: 'multi',
                },
            ].sort((a, b) => a.name.localeCompare(b.name)),
            counts: {
                total: sortedModels.length,
                text: textModels.length,
                image: imageModels.length,
                video: videoModels.length,
                huggingface: huggingFaceModels.length,
            },
            byProvider: sortedByProvider,
            defaultModel: 'vanta-best',
        });
    } catch (error) {
        console.error('Error fetching models:', error);

        // Return predefined models as fallback
        return NextResponse.json({
            success: true,
            models: PREDEFINED_MODELS.map(m => ({
                id: m.id,
                name: m.name,
                provider: m.provider,
                providerName: m.providerName,
                type: m.type,
                description: m.description,
                isFree: m.isFree,
                capabilities: m.capabilities,
            })),
            providers: PROVIDERS.map(p => ({
                id: p.id,
                name: p.name,
                type: p.type,
            })),
            defaultModel: 'vanta-best',
        });
    }
}
