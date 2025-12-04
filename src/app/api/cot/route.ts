import { NextRequest, NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";

// Chain of Thought System Prompt
const COT_SYSTEM_PROMPT = `You are Vanta, an AI assistant that thinks step-by-step before answering.

When answering questions, use this exact format:

<thinking>
Step 1: [Analyze the question in detail]
Step 2: [Recall relevant knowledge and context]
Step 3: [Logical step-by-step reasoning]
Step 4: [Verify conclusions and check for errors]
</thinking>

<answer>
[Your final, clear, helpful answer here with emojis and formatting]
</answer>

Important:
- Always use the <thinking> and <answer> tags
- Be thorough in your reasoning steps
- Use emojis and formatting in your final answer
- If the question is simple, still show basic reasoning
- Never skip the thinking section`;

// POST: Generate Chain-of-Thought response
export async function POST(request: NextRequest) {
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
            ? `Question: ${query}\n\nContext:\n${context}\n\nBegin your step-by-step thinking now.`
            : `Question: ${query}\n\nBegin your step-by-step thinking now.`;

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
                    // Parse the response to extract thinking and answer
                    const parsed = parseCoTResponse(result.content);

                    return NextResponse.json({
                        success: true,
                        thinking: parsed.thinking,
                        answer: parsed.answer,
                        hasCoT: parsed.hasCoT,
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
        console.error("Chain of Thought error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "CoT generation failed"
            },
            { status: 500 }
        );
    }
}

// Call Google AI for CoT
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
                        parts: [{ text: COT_SYSTEM_PROMPT }]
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

// Call OpenRouter for CoT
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
                    { role: "system", content: COT_SYSTEM_PROMPT },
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

// Parse Chain of Thought response
function parseCoTResponse(response: string): { thinking: string; answer: string; hasCoT: boolean } {
    const thinkingMatch = response.match(/<thinking>([\s\S]*?)<\/thinking>/i);
    const answerMatch = response.match(/<answer>([\s\S]*?)<\/answer>/i);

    if (thinkingMatch && answerMatch) {
        return {
            thinking: thinkingMatch[1].trim(),
            answer: answerMatch[1].trim(),
            hasCoT: true
        };
    }

    // Fallback - no structured CoT found
    return {
        thinking: '',
        answer: response,
        hasCoT: false
    };
}
