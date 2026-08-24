import type { MemoryRecord } from './useChatHistoryStore';

const EXPLICIT_MEMORY_PATTERN = /^(?:please\s+)?remember(?:\s+that)?\s+(.+)$/i;
const PERSONAL_FACT_PATTERN = /^(?:my name is|i am|i'm|i prefer|i like|i love|i work as|i live in)\s+(.+)$/i;

/** Extracts only clearly intentional, user-provided facts; ordinary chat is never saved automatically. */
export function extractExplicitMemory(message: string): string | null {
    const normalized = message.trim().replace(/^\[(?:Search|Think)(?:\+(?:Search|Think))?\]\s*/i, '');
    const explicit = normalized.match(EXPLICIT_MEMORY_PATTERN)?.[1];
    if (explicit) return explicit.trim().replace(/[.!?]+$/, '');

    const personalFact = normalized.match(PERSONAL_FACT_PATTERN);
    if (personalFact) return normalized.trim().replace(/[.!?]+$/, '');

    return null;
}

export function buildMemoryContext(
    memories: MemoryRecord[],
    moreAboutYou: string,
): string {
    const entries = [
        moreAboutYou.trim() ? `User profile: ${moreAboutYou.trim()}` : '',
        ...memories.map(memory => `Saved memory: ${memory.content}`),
    ].filter(Boolean);

    return entries.slice(0, 51).join('\n').slice(0, 8000);
}
