import { NextRequest, NextResponse } from "next/server";
import { API_KEYS, PREDEFINED_MODELS } from "@/lib/ai-config";

// Get image models
const IMAGE_MODELS = PREDEFINED_MODELS.filter(m => m.type === "image");

// GET: Get available image models
export async function GET() {
    return NextResponse.json({
        success: true,
        models: [
            {
                id: "vanta-imagent",
                name: "Vanta Imagent",
                provider: "huggingface",
                providerName: "Hugging Face",
                description: "High-quality AI image generation powered by Z-Image-Turbo",
            },
            ...IMAGE_MODELS.map(m => ({
                id: m.id,
                name: m.name,
                provider: m.provider,
                providerName: m.providerName,
                description: m.description,
            })),
        ],
        defaultModel: "vanta-imagent",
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

// Generate image using Hugging Face Inference API with fal-ai provider
async function generateWithHuggingFace(prompt: string): Promise<{ url: string; base64?: string }> {
    const HF_TOKEN = process.env.HF_TOKEN || API_KEYS.HUGGINGFACE;

    if (!HF_TOKEN) {
        throw new Error("HF_TOKEN is not configured");
    }

    // Use Hugging Face Inference API with fal-ai provider
    const response = await fetch(
        "https://router.huggingface.co/fal-ai/fal-ai/z-image-turbo",
        {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${HF_TOKEN}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                inputs: prompt,
                parameters: {
                    num_inference_steps: 4,
                }
            }),
        }
    );

    if (!response.ok) {
        // Try alternative endpoint format
        const altResponse = await fetch(
            "https://api-inference.huggingface.co/models/Tongyi-MAI/Z-Image-Turbo",
            {
                method: "POST",
                headers: {
                    "Authorization": `Bearer ${HF_TOKEN}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    inputs: prompt,
                }),
            }
        );

        if (!altResponse.ok) {
            const errorText = await altResponse.text();
            console.error("HuggingFace Image Error:", errorText);
            throw new Error(`Image generation failed: ${altResponse.status}`);
        }

        // HuggingFace returns image as blob
        const imageBlob = await altResponse.blob();
        const arrayBuffer = await imageBlob.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString('base64');
        const mimeType = imageBlob.type || 'image/png';

        return {
            url: `data:${mimeType};base64,${base64}`,
            base64: base64
        };
    }

    const result = await response.json();

    if (result.images && result.images.length > 0) {
        return { url: result.images[0].url };
    }

    // Handle blob response
    const imageBlob = await response.blob();
    const arrayBuffer = await imageBlob.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');

    return {
        url: `data:image/png;base64,${base64}`,
        base64: base64
    };
}

// Generate image using Fal.ai directly
async function generateWithFalAi(prompt: string, model: string, imageSize: string) {
    const response = await fetch(`https://fal.run/${model}`, {
        method: "POST",
        headers: {
            "Authorization": `Key ${API_KEYS.FAL_AI}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            prompt: prompt,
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
        return {
            url: result.images[0].url,
            width: result.images[0].width,
            height: result.images[0].height,
        };
    }

    throw new Error("No image generated");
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

        const selectedModel = model || "vanta-imagent";

        // Use Vanta Imagent (HuggingFace with Z-Image-Turbo) as default
        if (selectedModel === "vanta-imagent") {
            try {
                const result = await generateWithHuggingFace(finalPrompt);

                return NextResponse.json({
                    success: true,
                    url: result.url,
                    model: "vanta-imagent",
                    modelName: "Vanta Imagent",
                    provider: "huggingface",
                    providerName: "Vanta AI",
                    type: "image",
                    prompt: prompt,
                    timestamp: Date.now(),
                });
            } catch (hfError) {
                console.error("HuggingFace failed, falling back to Fal.ai:", hfError);
                // Fallback to Fal.ai
                const result = await generateWithFalAi(finalPrompt, "fal-ai/flux/schnell", imageSize);

                return NextResponse.json({
                    success: true,
                    url: result.url,
                    width: result.width,
                    height: result.height,
                    model: "vanta-imagent",
                    modelName: "Vanta Imagent",
                    provider: "fal-ai",
                    providerName: "Vanta AI",
                    type: "image",
                    prompt: prompt,
                    timestamp: Date.now(),
                });
            }
        }

        // Use Fal.ai for other models
        const modelInfo = IMAGE_MODELS.find(m => m.id === selectedModel) || {
            id: selectedModel,
            name: selectedModel.split("/").pop() || selectedModel,
            provider: "fal",
            providerName: "Fal.ai",
        };

        const result = await generateWithFalAi(finalPrompt, selectedModel, imageSize);

        return NextResponse.json({
            success: true,
            url: result.url,
            width: result.width,
            height: result.height,
            model: selectedModel,
            modelName: modelInfo.name,
            provider: modelInfo.provider,
            providerName: modelInfo.providerName,
            type: "image",
            prompt: prompt,
            timestamp: Date.now(),
        });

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
