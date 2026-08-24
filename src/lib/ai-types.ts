export type ChatTextPart = {
    type: 'text';
    text: string;
};

export type ChatImagePart = {
    type: 'image_url';
    image_url: { url: string };
};

export type ChatDocumentPart = {
    type: 'document';
    document: {
        filename: string;
        mimeType: string;
        data: string;
    };
};

export type ChatContentPart = ChatTextPart | ChatImagePart | ChatDocumentPart;
export type ChatContent = string | ChatContentPart[];

export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: ChatContent;
}

export function getTextFromContent(content: ChatContent): string {
    if (typeof content === 'string') return content;
    return content
        .filter((part): part is ChatTextPart => part.type === 'text')
        .map(part => part.text)
        .join('\n');
}

export function hasRichContent(content: ChatContent): boolean {
    return typeof content !== 'string' && content.some(part => part.type !== 'text');
}

export function isChatContent(value: unknown): value is ChatContent {
    if (typeof value === 'string') return value.length <= 120_000;
    if (!Array.isArray(value) || value.length === 0 || value.length > 32) return false;

    return value.every(part => {
        if (!part || typeof part !== 'object' || !('type' in part)) return false;
        if (part.type === 'text') return 'text' in part && typeof part.text === 'string';
        if (part.type === 'image_url') {
            return 'image_url' in part && typeof part.image_url === 'object' && part.image_url !== null &&
                'url' in part.image_url && typeof part.image_url.url === 'string';
        }
        if (part.type === 'document') {
            return 'document' in part && typeof part.document === 'object' && part.document !== null &&
                'filename' in part.document && typeof part.document.filename === 'string' &&
                'mimeType' in part.document && typeof part.document.mimeType === 'string' &&
                'data' in part.document && typeof part.document.data === 'string';
        }
        return false;
    });
}

export function isChatMessage(value: unknown): value is ChatMessage {
    return typeof value === 'object' && value !== null &&
        'role' in value && (value.role === 'system' || value.role === 'user' || value.role === 'assistant') &&
        'content' in value && isChatContent(value.content);
}
