import type { ChatContentPart } from './ai-types';

export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;
export const ACCEPTED_ATTACHMENT_TYPES = [
    'image/*',
    'application/pdf',
    'text/plain',
    'text/markdown',
    'text/csv',
    'text/html',
    'application/json',
    'application/xml',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
] as const;

const OFFICE_DOCUMENT_TYPES = new Set([
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

const isTextDocument = (file: File): boolean =>
    file.type.startsWith('text/') ||
    ['application/json', 'application/xml'].includes(file.type) ||
    /\.(txt|md|markdown|csv|html|htm|json|xml)$/i.test(file.name);

const isOfficeDocument = (file: File): boolean =>
    OFFICE_DOCUMENT_TYPES.has(file.type) ||
    /\.(pdf|doc|docx|xls|xlsx|ppt|pptx)$/i.test(file.name);

export function isSupportedAttachment(file: File): boolean {
    return file.type.startsWith('image/') || isTextDocument(file) || isOfficeDocument(file);
}

export function attachmentAcceptAttribute(): string {
    return ACCEPTED_ATTACHMENT_TYPES.join(',');
}

function fileToDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') resolve(reader.result);
            else reject(new Error(`Could not read ${file.name}.`));
        };
        reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
        reader.readAsDataURL(file);
    });
}

function dataUrlToBase64(dataUrl: string): string {
    return dataUrl.substring(dataUrl.indexOf(',') + 1);
}

export async function prepareAttachment(file: File): Promise<ChatContentPart> {
    if (!isSupportedAttachment(file)) {
        throw new Error(`I can't read “${file.name}”. Upload an image or a PDF, Word, Excel, PowerPoint, TXT, Markdown, CSV, JSON, XML, or HTML file.`);
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
        throw new Error(`“${file.name}” is too large. The maximum attachment size is 8 MB.`);
    }

    if (file.type.startsWith('image/')) {
        return {
            type: 'image_url',
            image_url: { url: await fileToDataUrl(file) },
        };
    }

    if (isTextDocument(file)) {
        const text = await file.text();
        if (!text.trim()) throw new Error(`“${file.name}” is empty, so there is nothing to analyze.`);
        return {
            type: 'text',
            text: `Uploaded document: ${file.name}\n\n${text.slice(0, 120_000)}`,
        };
    }

    const dataUrl = await fileToDataUrl(file);
    return {
        type: 'document',
        document: {
            filename: file.name,
            mimeType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
            data: dataUrlToBase64(dataUrl),
        },
    };
}
