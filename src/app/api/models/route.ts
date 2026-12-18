import { NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";
import { AUTO_MODEL_ID, getFreeModels } from "@/lib/free-models";

export const dynamic = "force-dynamic";

/** Lists only free models, with "Auto" first. */
export async function GET() {
    const models = await getFreeModels();
    return NextResponse.json({
        success: true,
        defaultModel: AUTO_MODEL_ID,
        configured: models.length > 0,
        imageGeneration: Boolean(API_KEYS.HUGGINGFACE),
        models: [
            {
                id: AUTO_MODEL_ID,
                name: "Auto",
                provider: "vanta",
                providerName: "Vanta",
                description: "Picks the best available free model and falls back automatically if one is busy",
                vision: models.some(m => m.vision),
                files: models.some(m => m.files),
                reasoning: true,
            },
            ...models,
        ],
    });
}
