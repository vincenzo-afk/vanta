import { NextRequest, NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";

// DeepSeek-style Thinking System Prompt
const THINKING_SYSTEM_PROMPT = `You are an AI assistant that always separates its internal reasoning from the final answer.

For every user query:

1) First produce a section labeled exactly:
THINKING_STATE:
- Summarize your chain-of-thought: restate the problem, break it into parts, reason step by step, consider alternatives, and note assumptions and uncertainties.
- Keep this as clear, numbered or bulleted text. Do NOT answer the question here.

2) Then produce a section labeled exactly:
FINAL_ANSWER:
- Give a concise, user-friendly answer.
- Use emojis, formatting, and clear structure.
- Refer back to key points from THINKING_STATE but do not repeat everything.

Always respond in this exact structure:

THINKING_STATE:
[your detailed step-by-step reasoning]

FINAL_ANSWER:
[your final answer]`;

// POST: Generate Thinking + Answer response
export async function POST(request: NextRequest) {
    const startTime = Date.now();

    try {
        const body = await request.json();
        const { query, context = "" } = body;

        if (!query || query.trim().length === 0) {
            return NextResponse.json(
                { error: "Query is required" },
                { status: 400 }
            );
        }

        // Build the prompt with context
        const fullPrompt = context
            ? `Question: ${query}\n\nContext:\n${context}`
            : `Question: ${query}`;

        // Try multiple providers
        const providers = [
            { name: "Google AI", fn: () => callGoogleAI(fullPrompt) },
            { name: "OpenRouter", fn: () => callOpenRouter(fullPrompt) },
        ];

        let lastError = "";

        for (const provider of providers) {
            try {
                const result = await provider.fn();
                if (result.success && result.content) {
                    // Parse the response
                    const parsed = splitThinking(result.content);
                    const thinkingTime = Math.round((Date.now() - startTime) / 1000);

                    return NextResponse.json({
                        success: true,
                        thinking: parsed.thinking,
                        answer: parsed.answer,
                        hasThinking: parsed.hasThinking,
                        thinkingTime,
                        rawContent: result.content,
                        provider: provider.name,
                    });
                }
                lastError = result.error || "Unknown error";
            } catch (error) {
                lastError = error instanceof Error ? error.message : "Provider failed";
                continue;
            }
        }

        return NextResponse.json({
            success: false,
            error: `All providers failed. Last error: ${lastError}`,
        });
    } catch (error) {
        console.error("Thinking API error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "Thinking generation failed"
            },
            { status: 500 }
        );
    }
}

// Call Google AI
async function callGoogleAI(prompt: string): Promise<{ success: boolean; content?: string; error?: string }> {
    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${API_KEYS.GOOGLE_AI}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    contents: [{
                        parts: [{ text: prompt }]
                    }],
                    systemInstruction: {
                        parts: [{ text: THINKING_SYSTEM_PROMPT }]
                    },
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 4096,
                    },
                }),
            }
        );

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            return { success: false, error: error.error?.message || `HTTP ${response.status}` };
        }

        const data = await response.json();
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

        return { success: true, content };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Google AI failed" };
    }
}

// Call OpenRouter
async function callOpenRouter(prompt: string): Promise<{ success: boolean; content?: string; error?: string }> {
    try {
        const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.OPENROUTER}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "google/gemma-2-9b-it:free",
                messages: [
                    { role: "system", content: THINKING_SYSTEM_PROMPT },
                    { role: "user", content: prompt }
                ],
                temperature: 0.7,
                max_tokens: 4096,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            return { success: false, error: error.error?.message || `HTTP ${response.status}` };
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || "";

        return { success: true, content };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "OpenRouter failed" };
    }
}

// Parse thinking and answer from response
function splitThinking(raw: string): { thinking: string; answer: string; hasThinking: boolean } {
    const tIdx = raw.indexOf('THINKING_STATE:');
    const aIdx = raw.indexOf('FINAL_ANSWER:');

    if (tIdx === -1 || aIdx === -1) {
        return { thinking: '', answer: raw, hasThinking: false };
    }

    const thinking = raw
        .slice(tIdx + 'THINKING_STATE:'.length, aIdx)
        .trim();
    const answer = raw
        .slice(aIdx + 'FINAL_ANSWER:'.length)
        .trim();

    return { thinking, answer, hasThinking: true };
}
