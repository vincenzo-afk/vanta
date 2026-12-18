const EXPLICIT_MEMORY = /^(?:please\s+)?(?:remember|don't forget|do not forget)(?:\s+that)?\s+(.+)$/i;
const PERSONAL_FACT = /^(?:my name is|call me|i am|i'm|i prefer|i like|i love|i hate|i work (?:as|at|on)|i live in|i study|my (?:job|birthday|favou?rite \w+) is)\s+(.{2,200})$/i;
const FORGET = /^(?:please\s+)?forget(?:\s+that)?\s+(.+)$/i;

/** Facts the user states on purpose ("remember that …", "my name is …"). Ordinary chat is never saved this way. */
export function extractExplicitMemory(message: string): string | null {
    const normalized = message.trim();
    if (normalized.length > 300 || normalized.includes('\n')) return null;
    const explicit = normalized.match(EXPLICIT_MEMORY)?.[1];
    if (explicit) return explicit.trim().replace(/[.!?]+$/, '');
    if (PERSONAL_FACT.test(normalized)) return normalized.replace(/[.!?]+$/, '');
    return null;
}

/** "forget that I live in Paris" → "I live in Paris" */
export function extractForgetRequest(message: string): string | null {
    return message.trim().match(FORGET)?.[1]?.trim().replace(/[.!?]+$/, '') ?? null;
}

const MEMORY_TAG = /<memory>([\s\S]*?)<\/memory>/gi;

/** Splits model output into visible text and any <memory> facts it asked to save. */
export function splitMemoryTags(text: string, streaming = false): { visible: string; facts: string[] } {
    const facts: string[] = [];
    const visible = text.replace(MEMORY_TAG, (_, fact: string) => {
        if (fact.trim()) facts.push(fact.trim());
        return '';
    });
    // Hide a tag that is still streaming in.
    const partial = !streaming ? -1 : visible.search(/<m(?:e(?:m(?:o(?:r(?:y(?:>[\s\S]*)?)?)?)?)?)?$/i);
    return { visible: (partial >= 0 ? visible.slice(0, partial) : visible).trimEnd(), facts };
}
