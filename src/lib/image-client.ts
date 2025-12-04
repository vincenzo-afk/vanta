// Fal.ai Image Generation Client

export interface ImageGenerationRequest {
    prompt: string;
    model?: string;
    width?: number;
    height?: number;
    num_images?: number;
    num_inference_steps?: number;
}

export interface ImageGenerationResponse {
    success: boolean;
    url?: string;
    width?: number;
    height?: number;
    model: string;
    modelName: string;
    error?: string;
}

// Available image models
export const IMAGE_MODELS = [
    { id: "fal-ai/flux/schnell", name: "FLUX Schnell", description: "Fast, high-quality images" },
    { id: "fal-ai/flux/dev", name: "FLUX Dev", description: "Highest quality, slower" },
    { id: "fal-ai/fast-sdxl", name: "Fast SDXL", description: "Fast Stable Diffusion XL" },
    { id: "fal-ai/stable-diffusion-v3-medium", name: "SD 3 Medium", description: "Stable Diffusion 3" },
];

// Size presets
export const IMAGE_SIZES = [
    { id: "square", name: "Square (1:1)", width: 1024, height: 1024 },
    { id: "landscape", name: "Landscape (16:9)", width: 1344, height: 768 },
    { id: "portrait", name: "Portrait (9:16)", width: 768, height: 1344 },
    { id: "wide", name: "Wide (21:9)", width: 1536, height: 640 },
];

export async function generateImage(
    apiKey: string,
    request: ImageGenerationRequest
): Promise<ImageGenerationResponse> {
    const model = request.model || "fal-ai/flux/schnell";
    const modelInfo = IMAGE_MODELS.find(m => m.id === model) || { id: model, name: model };

    try {
        // Determine image size
        let imageSize = "landscape_16_9";
        if (request.width && request.height) {
            if (request.width === request.height) {
                imageSize = "square";
            } else if (request.width > request.height) {
                imageSize = "landscape_16_9";
            } else {
                imageSize = "portrait_9_16";
            }
        }

        const response = await fetch(`https://fal.run/${model}`, {
            method: "POST",
            headers: {
                "Authorization": `Key ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                prompt: request.prompt,
                image_size: imageSize,
                num_inference_steps: request.num_inference_steps || 4,
                num_images: request.num_images || 1,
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
                success: true,
                url: result.images[0].url,
                width: result.images[0].width,
                height: result.images[0].height,
                model: model,
                modelName: modelInfo.name,
            };
        } else {
            throw new Error("No image generated");
        }
    } catch (error) {
        return {
            success: false,
            model: model,
            modelName: modelInfo.name,
            error: error instanceof Error ? error.message : "Unknown error",
        };
    }
}

// Detect image style from prompt
export function detectImageStyle(prompt: string): string {
    const lowerPrompt = prompt.toLowerCase();

    if (lowerPrompt.includes("realistic") || lowerPrompt.includes("photo") || lowerPrompt.includes("photograph")) {
        return "realistic";
    }
    if (lowerPrompt.includes("anime") || lowerPrompt.includes("manga") || lowerPrompt.includes("cartoon")) {
        return "anime";
    }
    if (lowerPrompt.includes("abstract") || lowerPrompt.includes("surreal")) {
        return "abstract";
    }
    if (lowerPrompt.includes("digital art") || lowerPrompt.includes("concept art")) {
        return "digital_art";
    }
    if (lowerPrompt.includes("oil painting") || lowerPrompt.includes("watercolor")) {
        return "painting";
    }

    return "general";
}

// Enhance prompt for better results
export function enhancePrompt(prompt: string, style?: string): string {
    let enhanced = prompt;

    // Add quality modifiers if not present
    if (!prompt.toLowerCase().includes("quality") && !prompt.toLowerCase().includes("detailed")) {
        enhanced += ", high quality, detailed";
    }

    // Add style-specific modifiers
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
        case "painting":
            enhanced += ", masterpiece, fine art";
            break;
    }

    return enhanced;
}
