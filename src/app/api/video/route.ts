import { NextRequest, NextResponse } from "next/server";
import { API_KEYS, PREDEFINED_MODELS } from "@/lib/ai-config";

// Get video models
const VIDEO_MODELS = PREDEFINED_MODELS.filter(m => m.type === "video");

// GET: Get available video models
export async function GET() {
    return NextResponse.json({
        success: true,
        models: VIDEO_MODELS.map(m => ({
            id: m.id,
            name: m.name,
            provider: m.provider,
            providerName: m.providerName,
            description: m.description,
        })),
        defaultModel: VIDEO_MODELS[0]?.id,
    });
}

// Generate base image for video
async function generateBaseImage(prompt: string): Promise<string | null> {
    try {
        const response = await fetch("https://fal.run/fal-ai/flux/schnell", {
            method: "POST",
            headers: {
                "Authorization": `Key ${API_KEYS.FAL_AI}`,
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
    model: string,
    requestId: string,
    maxAttempts: number = 90
): Promise<{ success: boolean; url?: string; error?: string }> {
    for (let i = 0; i < maxAttempts; i++) {
        await new Promise(resolve => setTimeout(resolve, 2000));

        try {
            const statusResponse = await fetch(
                `https://queue.fal.run/${model}/requests/${requestId}/status`,
                {
                    headers: {
                        "Authorization": `Key ${API_KEYS.FAL_AI}`,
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
                            "Authorization": `Key ${API_KEYS.FAL_AI}`,
                        },
                    }
                );

                if (resultResponse.ok) {
                    const videoResult = await resultResponse.json();
                    if (videoResult.video?.url) {
                        return { success: true, url: videoResult.video.url };
                    }
                }

                return { success: false, error: "Video URL not found in response" };
            } else if (status.status === "FAILED") {
                return { success: false, error: "Video generation failed" };
            }
        } catch {
            // Continue polling on network errors
        }
    }

    return { success: false, error: "Video generation timeout" };
}

// POST: Generate video
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { prompt, model, imageUrl } = body;

        if (!prompt) {
            return NextResponse.json(
                { error: "Prompt is required" },
                { status: 400 }
            );
        }

        const selectedModel = model || "fal-ai/minimax-video/image-to-video";
        const modelInfo = VIDEO_MODELS.find(m => m.id === selectedModel) || {
            id: selectedModel,
            name: selectedModel.split("/").pop() || selectedModel,
            provider: "fal",
            providerName: "Fal.ai",
        };

        // Get or generate base image
        let finalImageUrl = imageUrl;

        if (!finalImageUrl) {
            console.log("Generating base image for video...");
            finalImageUrl = await generateBaseImage(prompt);

            if (!finalImageUrl) {
                return NextResponse.json({
                    success: false,
                    model: selectedModel,
                    modelName: modelInfo.name,
                    provider: modelInfo.provider,
                    providerName: modelInfo.providerName,
                    error: "Failed to generate base image for video",
                });
            }
        }

        // Submit video generation request
        const response = await fetch(`https://queue.fal.run/${selectedModel}`, {
            method: "POST",
            headers: {
                "Authorization": `Key ${API_KEYS.FAL_AI}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                prompt: prompt,
                image_url: finalImageUrl,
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
        const pollResult = await pollVideoStatus(selectedModel, requestId);

        return NextResponse.json({
            success: pollResult.success,
            url: pollResult.url,
            model: selectedModel,
            modelName: modelInfo.name,
            provider: modelInfo.provider,
            providerName: modelInfo.providerName,
            type: "video",
            error: pollResult.error,
        });
    } catch (error) {
        console.error("Video generation error:", error);

        // Check for rate limit errors
        const errorMessage = error instanceof Error ? error.message : "Video generation failed";
        const isRateLimit = errorMessage.includes("429") ||
            errorMessage.toLowerCase().includes("rate limit") ||
            errorMessage.toLowerCase().includes("quota exceeded");

        if (isRateLimit) {
            return NextResponse.json({
                success: false,
                content: "Today's free limit reached. Please try again tomorrow or upgrade your plan.",
                error: "Today's free limit reached",
                isRateLimit: true
            });
        }

        return NextResponse.json(
            {
                success: false,
                error: errorMessage
            },
            { status: 500 }
        );
    }
}
