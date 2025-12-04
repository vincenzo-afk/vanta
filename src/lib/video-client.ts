// Fal.ai Video Generation Client

export interface VideoGenerationRequest {
    prompt: string;
    imageUrl?: string;
    model?: string;
    duration?: number;
}

export interface VideoGenerationResponse {
    success: boolean;
    url?: string;
    model: string;
    modelName: string;
    error?: string;
}

// Available video models
export const VIDEO_MODELS = [
    { id: "fal-ai/minimax-video/image-to-video", name: "MiniMax Video", description: "High quality image-to-video" },
    { id: "fal-ai/animatediff-v2v", name: "AnimateDiff", description: "Video-to-video animation" },
];

// First generate a base image for video
async function generateBaseImage(apiKey: string, prompt: string): Promise<string | null> {
    try {
        const response = await fetch("https://fal.run/fal-ai/flux/schnell", {
            method: "POST",
            headers: {
                "Authorization": `Key ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                prompt: prompt,
                image_size: "landscape_16_9",
                num_inference_steps: 4,
                num_images: 1,
            }),
        });

        if (!response.ok) {
            return null;
        }

        const result = await response.json();
        return result.images?.[0]?.url || null;
    } catch {
        return null;
    }
}

// Poll for video generation completion
async function pollVideoStatus(
    apiKey: string,
    model: string,
    requestId: string,
    maxAttempts: number = 90
): Promise<VideoGenerationResponse> {
    const modelInfo = VIDEO_MODELS.find(m => m.id === model) || { id: model, name: model };

    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));

        try {
            const statusResponse = await fetch(
                `https://queue.fal.run/${model}/requests/${requestId}/status`,
                {
                    headers: {
                        "Authorization": `Key ${apiKey}`,
                    },
                }
            );

            if (!statusResponse.ok) continue;

            const status = await statusResponse.json();

            if (status.status === "COMPLETED") {
                const resultResponse = await fetch(
                    `https://queue.fal.run/${model}/requests/${requestId}`,
                    {
                        headers: {
                            "Authorization": `Key ${apiKey}`,
                        },
                    }
                );

                if (resultResponse.ok) {
                    const videoResult = await resultResponse.json();
                    if (videoResult.video?.url) {
                        return {
                            success: true,
                            url: videoResult.video.url,
                            model: model,
                            modelName: modelInfo.name,
                        };
                    }
                }

                return {
                    success: false,
                    model: model,
                    modelName: modelInfo.name,
                    error: "Video URL not found in response",
                };
            } else if (status.status === "FAILED") {
                return {
                    success: false,
                    model: model,
                    modelName: modelInfo.name,
                    error: "Video generation failed",
                };
            }
            // IN_PROGRESS - continue polling
        } catch (error) {
            // Continue polling on network errors
        }
    }

    return {
        success: false,
        model: model,
        modelName: modelInfo.name,
        error: "Video generation timeout",
    };
}

export async function generateVideo(
    apiKey: string,
    request: VideoGenerationRequest
): Promise<VideoGenerationResponse> {
    const model = request.model || "fal-ai/minimax-video/image-to-video";
    const modelInfo = VIDEO_MODELS.find(m => m.id === model) || { id: model, name: model };

    try {
        // Get or generate base image
        let imageUrl = request.imageUrl;

        if (!imageUrl) {
            console.log("Generating base image for video...");
            const generatedImage = await generateBaseImage(apiKey, request.prompt);

            if (!generatedImage) {
                return {
                    success: false,
                    model: model,
                    modelName: modelInfo.name,
                    error: "Failed to generate base image for video",
                };
            }
            imageUrl = generatedImage;
        }

        // Submit video generation request
        const response = await fetch(`https://queue.fal.run/${model}`, {
            method: "POST",
            headers: {
                "Authorization": `Key ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                prompt: request.prompt,
                image_url: imageUrl,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("Fal.ai Video Error:", errorText);
            throw new Error(`Video generation failed: ${response.status}`);
        }

        const queueResult = await response.json();
        const requestId = queueResult.request_id;

        if (!requestId) {
            throw new Error("No request ID returned");
        }

        // Poll for completion
        return await pollVideoStatus(apiKey, model, requestId);
    } catch (error) {
        return {
            success: false,
            model: model,
            modelName: modelInfo.name,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}
