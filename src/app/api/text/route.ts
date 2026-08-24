import { NextRequest, NextResponse } from "next/server";
import { generateTextMultiProvider, fetchAllModels, detectIntent } from "@/lib/ai-client";
import { PREDEFINED_MODELS } from "@/lib/ai-config";
import { getTextFromContent, isChatMessage, type ChatMessage } from "@/lib/ai-types";

// GET: Fetch all available models from all providers
export async function GET() {
    try {
        const models = await fetchAllModels();

        return NextResponse.json({
            success: true,
            models: models.map(m => ({
                id: m.id,
                name: m.name,
                provider: m.provider,
                providerName: m.providerName,
                type: m.type,
                description: m.description,
                isFree: m.isFree,
                capabilities: m.capabilities,
            })),
            defaultModel: "vanta-best",
        });
    } catch (error) {
        console.error("Error fetching models:", error);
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
            defaultModel: "vanta-best",
        });
    }
}

// POST: Generate text using the multi-provider system
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { messages: rawMessages, model, temperature, max_tokens, customInstructions, nickname, memory } = body;

        if (!Array.isArray(rawMessages) || rawMessages.length === 0 || !rawMessages.every(isChatMessage)) {
            return NextResponse.json(
                { content: "I couldn't understand the message format. Please try again with text or a supported image/document.", error: "Messages array is required" },
                { status: 400 }
            );
        }

        const messages: ChatMessage[] = rawMessages;

        // Detect intent for routing using only text parts of rich messages.
        const lastUserMessage = messages.filter(m => m.role === "user").pop();
        const intent = detectIntent(lastUserMessage ? getTextFromContent(lastUserMessage.content) : "");

        // Prepare messages with custom instructions if provided
        const enrichedMessages = [...messages];

        // If custom instructions or nickname exist, add them to system message
        if (customInstructions || nickname) {
            const extraContext = [];
            if (nickname) {
                extraContext.push(`The user's name is "${nickname}". Use their name occasionally to make responses more personal.`);
            }
            if (customInstructions) {
                extraContext.push(`User's custom instructions: ${customInstructions}`);
            }

            // Prepend to user's last message as context
            if (extraContext.length > 0) {
                const systemNote = extraContext.join("\n");
                // Find existing system message or add one
                const systemIndex = enrichedMessages.findIndex((m: { role: string }) => m.role === "system");
                if (systemIndex >= 0) {
                    enrichedMessages[systemIndex] = {
                        ...enrichedMessages[systemIndex],
                        content: `${enrichedMessages[systemIndex].content}\n\n${systemNote}`,
                    };
                } else {
                    enrichedMessages.unshift({ role: "system", content: systemNote });
                }
            }
        }

        // Generate response using multi-provider system
        const result = await generateTextMultiProvider({
            messages: enrichedMessages,
            model: model || "vanta-best",
            temperature,
            max_tokens,
            memory: typeof memory === "string" ? memory.slice(0, 8000) : undefined,
        });

        // Check if this is an image/video routing response
        if (result.model === "vanta-image-router") {
            return NextResponse.json({
                success: true,
                content: "",
                model: result.model,
                modelName: result.modelName,
                provider: result.provider,
                providerName: result.providerName,
                intent: "image",
                requiresGeneration: true,
            });
        }

        if (result.model === "vanta-video-router") {
            return NextResponse.json({
                success: true,
                content: "",
                model: result.model,
                modelName: result.modelName,
                provider: result.provider,
                providerName: result.providerName,
                intent: "video",
                requiresGeneration: true,
            });
        }

        return NextResponse.json({
            success: result.success,
            content: result.content,
            model: result.model,
            modelName: result.modelName,
            provider: result.provider,
            providerName: result.providerName,
            usage: result.usage,
            intent,
            error: result.error,
        });
    } catch (error) {
        console.error("Text generation error:", error);

        // Check for rate limit errors
        const errorMessage = error instanceof Error ? error.message : "Text generation failed";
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
