import { NextRequest, NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";

// Block-by-Block Thinking System Prompt
const THINKING_SYSTEM_PROMPT = `You are an AI assistant that always shows its thinking briefly before the final answer, and then provides a detailed, block-by-block response.

For every user query, respond in this exact structure:

[THINKING_LINE]
A one-sentence summary of how you are interpreting the user's question and what approach you will take.

[ANSWER]
Start with a 1–2 sentence direct answer to the main question.

Then answer in multiple sections, each with a short Markdown header (##) such as "Overview", "Step-by-step process", "Code example", "Tips", etc.

Inside each section, write short paragraphs or bullet points.

Explain your reasoning step by step and include detailed technical information, examples, and best practices whenever helpful.

If there are multiple options, compare them clearly (use bullet points or a Markdown table when useful).

Keep the language clear and simple, but do not skip important details.

Do not apologize or explain how you work; just start answering the question directly.

Rules:
- THINKING_LINE must be short (1-2 sentences max).
- ANSWER must follow the block-by-block structure with Markdown headers.
- Never omit either section.`;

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
                    const parsed = parseThinkingAndAnswer(result.content);
                    const thinkingTime = Math.round((Date.now() - startTime) / 1000);

                    return NextResponse.json({
                        success: true,
                        thinkingLine: parsed.thinkingLine,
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

        // Check for rate limit errors
        const errorMessage = error instanceof Error ? error.message : "Thinking generation failed";
        const isRateLimit = errorMessage.includes("429") ||
            errorMessage.toLowerCase().includes("rate limit") ||
            errorMessage.toLowerCase().includes("quota exceeded");

        if (isRateLimit) {
            return NextResponse.json({
                success: false,
                thinkingLine: "Limit Reached",
                answer: "Today's free limit reached. Please try again tomorrow or upgrade your plan.",
                hasThinking: true,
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

// Parse thinking line and answer from response
function parseThinkingAndAnswer(raw: string): { thinkingLine: string; answer: string; hasThinking: boolean } {
    const lines = raw.trim().split('\n');

    // Check for [THINKING_LINE] format
    if (raw.includes('[THINKING_LINE]') || raw.includes('[ANSWER]')) {
        const thinkingLine = lines[0].replace(/^\[THINKING_LINE\]\s*/i, '').trim();
        const answer = lines.slice(1).join('\n').replace(/^\[ANSWER\]\s*/i, '').trim();
        return { thinkingLine, answer, hasThinking: true };
    }

    // Check for THINKING_STATE format (fallback)
    const tIdx = raw.indexOf('THINKING_STATE:');
    const aIdx = raw.indexOf('FINAL_ANSWER:');

    if (tIdx !== -1 && aIdx !== -1) {
        const thinking = raw.slice(tIdx + 'THINKING_STATE:'.length, aIdx).trim();
        const thinkingLine = thinking.split('.')[0] + '.';
        const answer = raw.slice(aIdx + 'FINAL_ANSWER:'.length).trim();
        return { thinkingLine, answer, hasThinking: true };
    }

    // No structured format - use first line as thinking
    if (lines.length > 1) {
        return {
            thinkingLine: lines[0].substring(0, 100),
            answer: lines.slice(1).join('\n'),
            hasThinking: true
        };
    }

    return { thinkingLine: '', answer: raw, hasThinking: false };
}
