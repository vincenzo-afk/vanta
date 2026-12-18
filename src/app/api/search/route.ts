import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SEARCH_TIMEOUT_MS = 12_000;
const MAX_SEARCH_HTML_BYTES = 512_000;
const MAX_PAGE_HTML_BYTES = 2_000_000;
const MAX_RESULTS = 6;
const MAX_CRAWLS = 4;

export interface SearchResult {
    title: string;
    url: string;
    snippet: string;
    content?: string;
    fetched?: boolean;
}

export interface SearchResponse {
    success: boolean;
    results: SearchResult[];
    summary?: string;
    error?: string;
}

function decodeHTMLEntities(text: string): string {
    return text
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)))
        .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCharCode(parseInt(code, 16)))
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&nbsp;/g, " ");
}

function stripHtml(html: string): string {
    return decodeHTMLEntities(
        html
            .replace(/<!--[\s\S]*?-->/g, " ")
            .replace(/<[^>]*>/g, " ")
            .replace(/\s+/g, " ")
            .trim(),
    );
}

function normalizeSearchUrl(rawUrl: string): string | null {
    try {
        const url = new URL(rawUrl, "https://html.duckduckgo.com");
        if (url.hostname.endsWith("duckduckgo.com") && url.pathname === "/l/") {
            const target = url.searchParams.get("uddg");
            if (target) return normalizeSearchUrl(target);
        }
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        return url.href;
    } catch {
        return null;
    }
}

function isPublicUrl(rawUrl: string): boolean {
    try {
        const url = new URL(rawUrl);
        if (url.protocol !== "http:" && url.protocol !== "https:") return false;
        const host = url.hostname.toLowerCase();
        if (host === "localhost" || host === "[::1]" || host.endsWith(".localhost") || host.endsWith(".local")) return false;
        if (/^(10|127)\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) return false;
        const private172 = host.match(/^172\.(\d{1,3})\./);
        if (private172 && Number(private172[1]) >= 16 && Number(private172[1]) <= 31) return false;
        if (host === "0.0.0.0" || host === "::" || host.startsWith("fc") || host.startsWith("fd")) return false;
        return true;
    } catch {
        return false;
    }
}

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
    if (!response.body) return (await response.text()).slice(0, maxBytes);
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let total = 0;
    let result = "";

    try {
        while (total < maxBytes) {
            const { done, value } = await reader.read();
            if (done) break;
            const remaining = maxBytes - total;
            const chunk = value.byteLength > remaining ? value.slice(0, remaining) : value;
            result += decoder.decode(chunk, { stream: true });
            total += chunk.byteLength;
            if (chunk.byteLength < value.byteLength) break;
        }
    } finally {
        await reader.cancel().catch(() => undefined);
    }
    return result + decoder.decode();
}

async function fetchPublicHtml(url: string, maxBytes: number): Promise<{ html: string; finalUrl: string } | null> {
    let currentUrl = url;
    for (let redirect = 0; redirect <= 2; redirect += 1) {
        if (!isPublicUrl(currentUrl)) return null;
        const response = await fetch(currentUrl, {
            cache: "no-store",
            redirect: "manual",
            signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
            headers: {
                "User-Agent": "VantaSearch/1.0 (+https://github.com/vincenzo-afk/vanta)",
                Accept: "text/html,application/xhtml+xml,text/plain;q=0.8",
            },
        });

        if (response.status >= 300 && response.status < 400) {
            const location = response.headers.get("location");
            if (!location) return null;
            currentUrl = new URL(location, currentUrl).href;
            continue;
        }
        if (!response.ok) return null;
        const contentType = response.headers.get("content-type") || "";
        if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml") && !contentType.includes("text/plain")) return null;
        return { html: await readLimitedText(response, maxBytes), finalUrl: currentUrl };
    }
    return null;
}

function extractReadablePage(html: string): { title: string; text: string } {
    const title = stripHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").slice(0, 240);
    const focusedHtml = html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i)?.[1]
        || html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]
        || html;
    const text = stripHtml(
        focusedHtml
            .replace(/<(script|style|nav|footer|header|aside|form|svg)\b[\s\S]*?<\/\1>/gi, " "),
    ).slice(0, 8_000);
    return { title, text };
}

async function searchDuckDuckGo(query: string): Promise<SearchResult[]> {
    const response = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
        headers: {
            "User-Agent": "VantaSearch/1.0 (+https://github.com/vincenzo-afk/vanta)",
            Accept: "text/html,application/xhtml+xml",
        },
    });
    // DuckDuckGo answers automated requests it declines with HTTP 202 and no results.
    if (response.status !== 200) throw new Error(`The free web search provider declined the request (HTTP ${response.status}).`);
    const html = await readLimitedText(response, MAX_SEARCH_HTML_BYTES);
    const results: SearchResult[] = [];
    const resultLink = /class=["'][^"']*result__a[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match: RegExpExecArray | null;

    while ((match = resultLink.exec(html)) && results.length < MAX_RESULTS) {
        const url = normalizeSearchUrl(match[1]);
        const title = stripHtml(match[2]);
        if (!url || !title || !isPublicUrl(url)) continue;
        const block = html.slice(match.index, match.index + 2_000);
        const snippet = stripHtml(block.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)(?:<\/a>|<\/div>)/i)?.[1] || "");
        if (!results.some(result => result.url === url)) results.push({ title, url, snippet: snippet.slice(0, 500) });
    }
    return results;
}

async function crawlResults(results: SearchResult[]): Promise<SearchResult[]> {
    const crawled = await Promise.all(results.slice(0, MAX_CRAWLS).map(async result => {
        try {
            const page = await fetchPublicHtml(result.url, MAX_PAGE_HTML_BYTES);
            if (!page) return result;
            const readable = extractReadablePage(page.html);
            if (!readable.text) return result;
            return {
                ...result,
                title: readable.title || result.title,
                url: page.finalUrl,
                content: readable.text,
                fetched: true,
                snippet: readable.text.slice(0, 500),
            };
        } catch (error) {
            console.warn("Could not crawl search result", result.url, error);
            return result;
        }
    }));
    return [...crawled, ...results.slice(MAX_CRAWLS)];
}

function formatGroundedSummary(query: string, results: SearchResult[]): string {
    if (results.length === 0) return `No public results were found for “${query}”. Try a more specific search.`;
    return [
        `Web search results for “${query}” (free DuckDuckGo search with public-page extraction):`,
        ...results.map((result, index) => [
            `${index + 1}. ${result.title}`,
            `URL: ${result.url}`,
            `Search snippet: ${result.snippet || "No snippet returned."}`,
            result.content ? `Fetched page text: ${result.content.slice(0, 1_800)}` : "Page text could not be fetched; use the search snippet only.",
        ].join("\n")),
    ].join("\n\n").slice(0, 20_000);
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const query = typeof body?.query === "string" ? body.query.trim().slice(0, 500) : "";
        if (!query) {
            return NextResponse.json({ success: false, error: "Query is required", results: [] } satisfies SearchResponse, { status: 400 });
        }

        const searchResults = await searchDuckDuckGo(query);
        const crawledResults = await crawlResults(searchResults);
        const summary = formatGroundedSummary(query, crawledResults);

        return NextResponse.json({
            success: true,
            results: crawledResults,
            summary,
        } satisfies SearchResponse);
    } catch (error) {
        const message = error instanceof Error ? error.message : "Free web search failed";
        console.error("Search API error:", message);
        return NextResponse.json({ success: false, error: message, results: [], summary: `I couldn't search the public web right now. ${message}` } satisfies SearchResponse, { status: 502 });
    }
}
