import { NextRequest, NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Free image model served by the Hugging Face Inference free tier.
const IMAGE_MODEL = "black-forest-labs/FLUX.1-schnell";

export async function GET() {
    return NextResponse.json({ success: true, available: Boolean(API_KEYS.HUGGINGFACE), model: IMAGE_MODEL });
}

export async function POST(request: NextRequest) {
    let prompt = "";
    try {
        const body = await request.json();
        prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, 1000) : "";
    } catch {
        // handled below
    }
    if (!prompt) return NextResponse.json({ success: false, error: "Prompt is required" }, { status: 400 });
    if (!API_KEYS.HUGGINGFACE) {
        return NextResponse.json({ success: false, error: "Image generation is not configured. Add HF_TOKEN (a free Hugging Face token) to your environment." }, { status: 503 });
    }

    try {
        const response = await fetch(`https://router.huggingface.co/hf-inference/models/${IMAGE_MODEL}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${API_KEYS.HUGGINGFACE}`, "Content-Type": "application/json", Accept: "image/jpeg" },
            body: JSON.stringify({ inputs: prompt }),
            signal: AbortSignal.timeout(110_000),
        });
        const type = response.headers.get("content-type") ?? "";
        if (!response.ok || !type.startsWith("image/")) {
            const detail = await response.text().catch(() => "");
            throw new Error(`${response.status} ${detail.slice(0, 200)}`.trim());
        }
        const base64 = Buffer.from(await response.arrayBuffer()).toString("base64");
        return NextResponse.json({
            success: true,
            url: `data:${type};base64,${base64}`,
            model: IMAGE_MODEL,
            modelName: "FLUX.1 schnell",
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        const limited = /429|quota|rate|credits/i.test(message);
        return NextResponse.json({
            success: false,
            error: limited ? "The free image quota is used up for now. Please try again later." : `Image generation failed: ${message}`,
        }, { status: limited ? 429 : 502 });
    }
}
