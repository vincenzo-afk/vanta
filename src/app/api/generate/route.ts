import { NextRequest, NextResponse } from "next/server";

// Legacy route - redirects to specific routes
export async function POST(request: NextRequest) {
    const body = await request.json();
    const { type, prompt } = body;

    const baseUrl = request.nextUrl.origin;

    if (type === "video") {
        const response = await fetch(`${baseUrl}/api/video`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt }),
        });
        return NextResponse.json(await response.json());
    } else {
        // Default to image
        const response = await fetch(`${baseUrl}/api/image`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt }),
        });
        return NextResponse.json(await response.json());
    }
}
