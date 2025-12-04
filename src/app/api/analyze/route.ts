import { NextRequest, NextResponse } from "next/server";

export interface FileAnalysisResult {
    success: boolean;
    analysis?: {
        type: string;
        name: string;
        size: string;
        summary: string;
        extractedText?: string;
    };
    error?: string;
}

// Simple file type detection and text extraction
function analyzeFile(base64Data: string, fileName: string, mimeType: string): FileAnalysisResult['analysis'] {
    const sizeInBytes = Math.ceil((base64Data.length * 3) / 4);
    const sizeFormatted = sizeInBytes > 1024 * 1024
        ? `${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`
        : sizeInBytes > 1024
            ? `${(sizeInBytes / 1024).toFixed(2)} KB`
            : `${sizeInBytes} bytes`;

    // Determine file type and provide appropriate summary
    if (mimeType.startsWith('image/')) {
        return {
            type: 'image',
            name: fileName,
            size: sizeFormatted,
            summary: `This is an image file (${mimeType.split('/')[1]?.toUpperCase() || 'unknown format'}). I can see and analyze the visual content of this image.`,
        };
    }

    if (mimeType.includes('pdf')) {
        return {
            type: 'pdf',
            name: fileName,
            size: sizeFormatted,
            summary: `This is a PDF document. For full PDF text extraction, consider using a PDF parsing library. I can help answer questions based on the document context you provide.`,
        };
    }

    if (mimeType.includes('text') || mimeType.includes('json') || mimeType.includes('javascript') || mimeType.includes('typescript')) {
        // Try to decode text content
        try {
            const textContent = Buffer.from(base64Data, 'base64').toString('utf-8');
            const preview = textContent.slice(0, 1000);

            return {
                type: 'text',
                name: fileName,
                size: sizeFormatted,
                summary: `This is a text file. Here's the content preview:`,
                extractedText: preview + (textContent.length > 1000 ? '\n\n... (content truncated)' : ''),
            };
        } catch {
            return {
                type: 'text',
                name: fileName,
                size: sizeFormatted,
                summary: `This is a text file but I couldn't decode its content.`,
            };
        }
    }

    if (mimeType.includes('msword') || mimeType.includes('wordprocessingml')) {
        return {
            type: 'document',
            name: fileName,
            size: sizeFormatted,
            summary: `This is a Word document. For full text extraction, a document parser would be needed. I can help answer questions based on the context you provide about this document.`,
        };
    }

    if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) {
        return {
            type: 'spreadsheet',
            name: fileName,
            size: sizeFormatted,
            summary: `This is a spreadsheet file. For data extraction, a spreadsheet parser would be needed. Please describe the data or paste specific cells you'd like me to help with.`,
        };
    }

    return {
        type: 'unknown',
        name: fileName,
        size: sizeFormatted,
        summary: `This is a ${mimeType || 'unknown'} file. I may have limited ability to analyze its contents directly.`,
    };
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { file, fileName, mimeType } = body;

        if (!file) {
            return NextResponse.json(
                { success: false, error: 'No file provided' },
                { status: 400 }
            );
        }

        // Remove data URL prefix if present
        const base64Data = file.replace(/^data:[^;]+;base64,/, '');

        const analysis = analyzeFile(base64Data, fileName || 'unknown', mimeType || 'application/octet-stream');

        return NextResponse.json({
            success: true,
            analysis,
        });

    } catch (error) {
        console.error('File analysis error:', error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : 'File analysis failed',
            },
            { status: 500 }
        );
    }
}
