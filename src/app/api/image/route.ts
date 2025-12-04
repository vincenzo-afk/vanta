import { NextRequest, NextResponse } from "next/server";
import { API_KEYS, PREDEFINED_MODELS } from "@/lib/ai-config";

// Get image models
const IMAGE_MODELS = PREDEFINED_MODELS.filter(m => m.type === "image");

// GET: Get available image models
export async function GET() {
    return NextResponse.json({
        success: true,
        models: IMAGE_MODELS.map(m => ({
            id: m.id,
            name: m.name,
            provider: m.provider,
            providerName: m.providerName,
            description: m.description,
        })),
        defaultModel: IMAGE_MODELS[0]?.id,
    });
}

// Detect image style from prompt
function detectImageStyle(prompt: string): string {
    const lowerPrompt = prompt.toLowerCase();

    if (lowerPrompt.includes("realistic") || lowerPrompt.includes("photo")) {
        return "realistic";
    }
    if (lowerPrompt.includes("anime") || lowerPrompt.includes("manga")) {
        return "anime";
    }
    if (lowerPrompt.includes("abstract") || lowerPrompt.includes("surreal")) {
        return "abstract";
    }
    if (lowerPrompt.includes("digital art") || lowerPrompt.includes("concept art")) {
        return "digital_art";
    }

    return "general";
}

// Enhance prompt for better results
function enhancePrompt(prompt: string, style?: string): string {
    let enhanced = prompt;

    if (!prompt.toLowerCase().includes("quality") && !prompt.toLowerCase().includes("detailed")) {
        enhanced += ", high quality, detailed";
    }

    switch (style) {
        case "realistic":
            enhanced += ", photorealistic, 8k, ultra detailed";
            break;
        case "anime":
            enhanced += ", anime style, vibrant colors";
            break;
        case "digital_art":
            enhanced += ", digital art, trending on artstation";
            break;
    }

    return enhanced;
}

// POST: Generate image
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { prompt, model, width, height, enhance = true } = body;

        if (!prompt) {
            return NextResponse.json(
                { error: "Prompt is required" },
                { status: 400 }
            );
        }

        const selectedModel = model || "fal-ai/flux/schnell";
        const modelInfo = IMAGE_MODELS.find(m => m.id === selectedModel) || {
            id: selectedModel,
            name: selectedModel.split("/").pop() || selectedModel,
            provider: "fal",
            providerName: "Fal.ai",
        };

        // Optionally enhance the prompt
        let finalPrompt = prompt;
        if (enhance) {
            const style = detectImageStyle(prompt);
            finalPrompt = enhancePrompt(prompt, style);
        }

        // Determine image size
        let imageSize = "landscape_16_9";
        if (width && height) {
            if (width === height) {
                imageSize = "square";
            } else if (width > height) {
                imageSize = "landscape_16_9";
            } else {
                imageSize = "portrait_9_16";
            }
        }

        const response = await fetch(`https://fal.run/${selectedModel}`, {
            method: "POST",
            headers: {
                "Authorization": `Key ${API_KEYS.FAL_AI}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                prompt: finalPrompt,
                image_size: imageSize,
                num_inference_steps: 4,
                num_images: 1,
            }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("Fal.ai Image Error:", errorText);
            throw new Error(`Image generation failed: ${response.status}`);
        }

        const result = await response.json();

        if (result.images && result.images.length > 0) {
            return NextResponse.json({
                success: true,
                url: result.images[0].url,
                width: result.images[0].width,
                height: result.images[0].height,
                model: selectedModel,
                modelName: modelInfo.name,
                provider: modelInfo.provider,
                providerName: modelInfo.providerName,
                type: "image",
            });
        } else {
            throw new Error("No image generated");
        }
    } catch (error) {
        console.error("Image generation error:", error);

        // Check for rate limit errors
        const errorMessage = error instanceof Error ? error.message : "Image generation failed";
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
