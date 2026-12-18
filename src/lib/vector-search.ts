export type VectorSourceType = 'document' | 'memory' | 'chat';

export interface VectorIndexItem {
    id: string;
    sourceType: VectorSourceType;
    sourceId: string;
    title: string;
    content: string;
    embedding: number[];
    createdAt: number;
    mimeType?: string;
}

export interface VectorSearchMatch extends VectorIndexItem {
    score: number;
}

export const VECTOR_DIMENSIONS = 256;
const CHUNK_SIZE = 1_200;
const CHUNK_OVERLAP = 180;

function hash(value: string): number {
    let result = 2_166_136_261;
    for (let index = 0; index < value.length; index += 1) {
        result ^= value.charCodeAt(index);
        result = Math.imul(result, 16_777_619);
    }
    return result >>> 0;
}

function tokensFor(text: string): string[] {
    return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
}

export function embedText(text: string): number[] {
    const tokens = tokensFor(text);
    const vector = new Array<number>(VECTOR_DIMENSIONS).fill(0);

    const addFeature = (feature: string, weight: number) => {
        const bucket = hash(feature) % VECTOR_DIMENSIONS;
        const sign = (hash(`sign:${feature}`) & 1) === 0 ? 1 : -1;
        vector[bucket] += sign * weight;
    };

    tokens.forEach((token, index) => {
        addFeature(`term:${token}`, 1);
        if (index > 0) addFeature(`bigram:${tokens[index - 1]}:${token}`, 0.6);
    });

    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    return magnitude === 0 ? vector : vector.map(value => value / magnitude);
}

export function cosineSimilarity(left: number[], right: number[]): number {
    const length = Math.min(left.length, right.length);
    let score = 0;
    for (let index = 0; index < length; index += 1) score += left[index] * right[index];
    return score;
}

export function chunkText(text: string): string[] {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!normalized) return [];

    const chunks: string[] = [];
    let start = 0;
    while (start < normalized.length) {
        const end = Math.min(start + CHUNK_SIZE, normalized.length);
        const chunk = normalized.slice(start, end).trim();
        if (chunk) chunks.push(chunk);
        if (end === normalized.length) break;
        start = Math.max(end - CHUNK_OVERLAP, start + 1);
    }
    return chunks;
}

export function makeVectorItems(
    sourceType: VectorSourceType,
    sourceId: string,
    title: string,
    text: string,
    mimeType?: string,
): VectorIndexItem[] {
    return chunkText(text).map((content, index) => ({
        id: `${sourceType}:${sourceId}:${index}`,
        sourceType,
        sourceId,
        title,
        content,
        embedding: embedText(content),
        createdAt: Date.now(),
        mimeType,
    }));
}

export function searchVectorItems(
    items: VectorIndexItem[],
    query: string,
    limit = 6,
    minimumScore = 0.08,
): VectorSearchMatch[] {
    const queryEmbedding = embedText(query);
    return items
        .map(item => ({ ...item, score: cosineSimilarity(queryEmbedding, item.embedding) }))
        .filter(item => item.score >= minimumScore)
        .sort((left, right) => right.score - left.score)
        .slice(0, limit);
}
