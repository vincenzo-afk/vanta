import { NextRequest, NextResponse } from "next/server";
import { API_KEYS } from "@/lib/ai-config";

interface ThinkingAnalysis {
    core_thought: string;
    assumptions: string[];
    intentions: string[];
    knowledge_gaps: string[];
    emotional_state: string;
    confidence: number;
}

// Think inference prompt
const THINK_INFERENCE_PROMPT = (userQuery: string) => `Analyze this user query: "${userQuery}"

Infer EXACTLY what the user is thinking, their underlying assumptions, hidden intentions, knowledge gaps, and emotional state.

Format as JSON only:
{
  "core_thought": "One-sentence summary of what user truly thinks",
  "assumptions": ["assumption 1", "assumption 2"],
  "intentions": ["primary goal", "secondary goal"],
  "knowledge_gaps": ["gap 1", "gap 2"],
  "emotional_state": "emotion + confidence level",
  "confidence": 0.95
}

Be brutally honest, psychologically accurate, never hallucinate. If uncertain, lower the confidence score.`;

// POST: Analyze user's thinking
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { query } = body;

        if (typeof query !== "string" || query.trim().length === 0) {
            return NextResponse.json(
                { error: "Query is required" },
                { status: 400 }
            );
        }

        // Try multiple providers in order of preference
        const providers = [
            API_KEYS.GOOGLE_AI ? { name: "Google AI", fn: () => callGoogleAI(query) } : null,
            API_KEYS.OPENROUTER ? { name: "OpenRouter", fn: () => callOpenRouter(query) } : null,
            API_KEYS.GROK ? { name: "Grok", fn: () => callGrok(query) } : null,
        ].filter((provider): provider is { name: string; fn: () => Promise<{ success: boolean; thinking?: ThinkingAnalysis; error?: string }> } => provider !== null);

        let lastError = "";

        for (const provider of providers) {
            try {
                const result = await provider.fn();
                if (result.success) {
                    return NextResponse.json({
                        success: true,
                        thinking: result.thinking,
                        provider: provider.name,
                    });
                }
                lastError = result.error || "Unknown error";
            } catch (error) {
                lastError = error instanceof Error ? error.message : "Provider failed";
                continue;
            }
        }

        // All providers failed
        return NextResponse.json({
            success: false,
            error: `All providers failed. Last error: ${lastError}`,
        });
    } catch (error) {
        console.error("Think inference error:", error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : "Think inference failed"
            },
            { status: 500 }
        );
    }
}

// Call Google AI (Gemini) for thinking
async function callGoogleAI(query: string): Promise<{ success: boolean; thinking?: ThinkingAnalysis; error?: string }> {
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
                        parts: [{ text: THINK_INFERENCE_PROMPT(query) }]
                    }],
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 1024,
                    },
                }),
            }
        );

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            return { success: false, error: error.error?.message || `HTTP ${response.status}` };
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";

        // Parse JSON from response
        const thinking = parseThinkingJSON(text);
        if (!thinking) {
            return { success: false, error: "Failed to parse thinking JSON" };
        }

        return { success: true, thinking };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Google AI failed" };
    }
}

// Call OpenRouter for thinking
async function callOpenRouter(query: string): Promise<{ success: boolean; thinking?: ThinkingAnalysis; error?: string }> {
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
                    { role: "user", content: THINK_INFERENCE_PROMPT(query) }
                ],
                temperature: 0.7,
                max_tokens: 1024,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            return { success: false, error: error.error?.message || `HTTP ${response.status}` };
        }

        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || "";

        const thinking = parseThinkingJSON(text);
        if (!thinking) {
            return { success: false, error: "Failed to parse thinking JSON" };
        }

        return { success: true, thinking };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "OpenRouter failed" };
    }
}

// Call Grok for thinking
async function callGrok(query: string): Promise<{ success: boolean; thinking?: ThinkingAnalysis; error?: string }> {
    try {
        const response = await fetch("https://api.x.ai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${API_KEYS.GROK}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "grok-beta",
                messages: [
                    { role: "user", content: THINK_INFERENCE_PROMPT(query) }
                ],
                temperature: 0.7,
                max_tokens: 1024,
            }),
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            return { success: false, error: error.error?.message || `HTTP ${response.status}` };
        }

        const data = await response.json();
        const text = data.choices?.[0]?.message?.content || "";

        const thinking = parseThinkingJSON(text);
        if (!thinking) {
            return { success: false, error: "Failed to parse thinking JSON" };
        }

        return { success: true, thinking };
    } catch (error) {
        return { success: false, error: error instanceof Error ? error.message : "Grok failed" };
    }
}

// Parse thinking JSON from response text
function isThinkingAnalysis(value: unknown): value is ThinkingAnalysis {
    if (typeof value !== "object" || value === null) return false;
    const record = value as Record<string, unknown>;
    return typeof record.core_thought === "string" &&
        Array.isArray(record.assumptions) && record.assumptions.every(item => typeof item === "string") &&
        Array.isArray(record.intentions) && record.intentions.every(item => typeof item === "string") &&
        Array.isArray(record.knowledge_gaps) && record.knowledge_gaps.every(item => typeof item === "string") &&
        typeof record.emotional_state === "string" &&
        typeof record.confidence === "number";
}

function parseThinkingJSON(text: string): ThinkingAnalysis {
    const fallback: ThinkingAnalysis = {
        core_thought: "Unable to fully analyze - processing with limited context",
        assumptions: ["User is seeking information or assistance"],
        intentions: ["Get a helpful response"],
        knowledge_gaps: ["Context unclear"],
        emotional_state: "Neutral - information seeking",
        confidence: 0.5,
    };

    try {
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        const parsed: unknown = JSON.parse(jsonMatch?.[0] ?? text);
        return isThinkingAnalysis(parsed) ? parsed : fallback;
    } catch {
        return fallback;
    }
}
