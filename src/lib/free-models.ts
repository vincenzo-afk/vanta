// Server-only catalog of FREE chat models.
// Only models that cost nothing to call are ever returned:
//  - OpenRouter models whose prompt and completion price are both "0"
//  - Google Gemini "flash" models, which are covered by the Gemini API free tier
import { API_KEYS } from "./ai-config";

export interface FreeModel {
    id: string;
    name: string;
    provider: "openrouter" | "google";
    providerName: string;
    description?: string;
    contextLength?: number;
    vision: boolean;
    files: boolean;
    reasoning: boolean;
}

export const AUTO_MODEL_ID = "vanta-auto";

interface OpenRouterRecord {
    id: string;
    name?: string;
    description?: string;
    context_length?: number;
    pricing?: { prompt?: string; completion?: string; request?: string };
    architecture?: { input_modalities?: string[]; output_modalities?: string[] };
    supported_parameters?: string[];
}

interface GoogleRecord {
    name: string;
    displayName?: string;
    description?: string;
    inputTokenLimit?: number;
    supportedGenerationMethods?: string[];
}

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache: { at: number; models: FreeModel[] } | null = null;
let inflight: Promise<FreeModel[]> | null = null;

const isZero = (value?: string) => value === undefined || Number(value) === 0;

async function fetchJson<T>(url: string, init: RequestInit = {}, timeoutMs = 8000): Promise<T | null> {
    try {
        const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
        if (!response.ok) return null;
        return (await response.json()) as T;
    } catch {
        return null;
    }
}

async function fetchOpenRouterFree(): Promise<FreeModel[]> {
    if (!API_KEYS.OPENROUTER) return [];
    const data = await fetchJson<{ data?: OpenRouterRecord[] }>("https://openrouter.ai/api/v1/models", {
        headers: { Authorization: `Bearer ${API_KEYS.OPENROUTER}` },
    });
    return (data?.data ?? [])
        .filter(m =>
            m.pricing?.prompt === "0" && m.pricing?.completion === "0" && isZero(m.pricing?.request) &&
            !m.id.startsWith("~") && // "~" ids are moving aliases that duplicate a listed model
            (m.architecture?.output_modalities ?? ["text"]).every(x => x === "text"),
        )
        .map(m => {
            const inputs = m.architecture?.input_modalities ?? ["text"];
            return {
                id: m.id,
                name: (m.name ?? m.id).replace(/\s*\(free\)\s*$/i, ""),
                provider: "openrouter" as const,
                providerName: "OpenRouter",
                description: m.description?.split("\n")[0]?.slice(0, 160),
                contextLength: m.context_length,
                vision: inputs.includes("image"),
                files: inputs.includes("file"),
                reasoning: (m.supported_parameters ?? []).includes("reasoning"),
            };
        });
}

async function fetchGoogleFree(): Promise<FreeModel[]> {
    if (!API_KEYS.GOOGLE_AI) return [];
    const data = await fetchJson<{ models?: GoogleRecord[] }>(
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
        { headers: { "x-goog-api-key": API_KEYS.GOOGLE_AI } },
    );
    return (data?.models ?? [])
        .filter(m => {
            const id = m.name.replace("models/", "");
            return m.supportedGenerationMethods?.includes("generateContent") &&
                /^gemini-.*flash/.test(id) &&
                !/(image|tts|audio|live|exp|preview-\d{2}-\d{2}|embedding)/.test(id);
        })
        .map(m => {
            const id = m.name.replace("models/", "");
            return {
                id,
                name: m.displayName ?? id,
                provider: "google" as const,
                providerName: "Google (free tier)",
                description: m.description?.slice(0, 160),
                contextLength: m.inputTokenLimit,
                vision: true,
                files: true,
                reasoning: /2\.5|thinking|[3-9]\./.test(id),
            };
        });
}

/** All currently available free models, cached for 10 minutes. */
export async function getFreeModels(): Promise<FreeModel[]> {
    if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.models;
    if (inflight) return inflight;
    inflight = (async () => {
        const [openRouter, google] = await Promise.all([fetchOpenRouterFree(), fetchGoogleFree()]);
        const models = [...google, ...openRouter].sort((a, b) => a.name.localeCompare(b.name));
        // Keep the last good list if a refresh comes back empty (network blip).
        if (models.length > 0 || !cache) cache = { at: Date.now(), models };
        return cache.models;
    })().finally(() => { inflight = null; });
    return inflight;
}

// Quality heuristic used by Auto. The free catalog changes often, so this uses model
// families and parameter counts instead of exact ids.
const STRONG_FAMILIES = [/gemini-[\d.]+-flash/, /glm-\d/, /deepseek/, /qwen3/, /kimi/, /gpt-oss/, /nemotron.*(ultra|super)/, /llama-4/, /gemma-4/, /mistral-(medium|large|small)/];
const CODING_FAMILIES = [/coder/, /devstral/, /deepseek/, /qwen3/, /glm/];
const WEAK = /toolcall|tool-call|guard|embed|1\.7b|\b[1-3]b\b|nano|lightning|tiny|mini\b/;

function quality(model: FreeModel, coding: boolean): number {
    if (model.id === "openrouter/free") return -1000; // random free router: last-resort fallback
    let score = 0;
    if (model.provider === "google") score += 1000;
    const families = coding ? [...CODING_FAMILIES, ...STRONG_FAMILIES] : STRONG_FAMILIES;
    const family = families.findIndex(p => p.test(model.id));
    if (family >= 0) score += 500 - family * 10;
    const size = Number(model.id.match(/(\d+(?:\.\d+)?)b\b/)?.[1] ?? 0);
    score += Math.min(size, 600) / 2;
    if (WEAK.test(model.id)) score -= 400;
    return score;
}

export interface Requirements {
    vision?: boolean;
    files?: boolean;
    coding?: boolean;
    reasoning?: boolean;
}

/** Ordered fallback chain for a request. The chosen model comes first when given. */
export function rankCandidates(models: FreeModel[], req: Requirements, chosenId?: string): FreeModel[] {
    const fits = (m: FreeModel) => (!req.vision || m.vision) && (!req.files || m.files);
    const chosen = chosenId && chosenId !== AUTO_MODEL_ID ? models.find(m => m.id === chosenId) : undefined;
    const ranked = models
        .filter(m => fits(m) && m.id !== chosen?.id)
        .sort((a, b) =>
            (req.reasoning ? Number(b.reasoning) - Number(a.reasoning) : 0) ||
            quality(b, Boolean(req.coding)) - quality(a, Boolean(req.coding)) ||
            (b.contextLength ?? 0) - (a.contextLength ?? 0),
        );
    return chosen ? [chosen, ...ranked] : ranked;
}
