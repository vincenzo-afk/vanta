import { NextRequest, NextResponse } from "next/server";

export interface SearchResult {
    title: string;
    url: string;
    snippet: string;
}

export interface SearchResponse {
    success: boolean;
    results: SearchResult[];
    summary?: string;
    error?: string;
}

// DuckDuckGo Instant Answer API (no API key required)
async function searchDuckDuckGo(query: string): Promise<SearchResult[]> {
    try {
        // Use DuckDuckGo HTML search (more reliable for general searches)
        const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;

        const response = await fetch(searchUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                'Accept': 'text/html,application/xhtml+xml',
            },
        });

        if (!response.ok) {
            throw new Error(`DuckDuckGo search failed: ${response.status}`);
        }

        const html = await response.text();

        // Parse HTML to extract search results
        const results: SearchResult[] = [];

        // Extract result blocks using regex (simple parsing)
        const resultRegex = /<a[^>]*class="result__a"[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([^<]*)/gi;

        let match;
        while ((match = resultRegex.exec(html)) !== null && results.length < 5) {
            const url = match[1];
            const title = match[2].trim();
            const snippet = match[3].trim();

            if (url && title) {
                results.push({
                    url: url.startsWith('//') ? `https:${url}` : url,
                    title: decodeHTMLEntities(title),
                    snippet: decodeHTMLEntities(snippet),
                });
            }
        }

        // Fallback: Try extracting from different HTML structure
        if (results.length === 0) {
            const altRegex = /<h2[^>]*class="result__title"[^>]*>[\s\S]*?<a[^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>[\s\S]*?<div[^>]*class="result__body"[^>]*>([^<]*)/gi;
            while ((match = altRegex.exec(html)) !== null && results.length < 5) {
                results.push({
                    url: match[1],
                    title: decodeHTMLEntities(match[2].trim()),
                    snippet: decodeHTMLEntities(match[3].trim()),
                });
            }
        }

        return results;
    } catch (error) {
        console.error('DuckDuckGo search error:', error);
        return [];
    }
}

function decodeHTMLEntities(text: string): string {
    return text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/<[^>]*>/g, ''); // Remove any remaining HTML tags
}

// Alternative: Use DuckDuckGo Instant Answer API for quick facts
async function getInstantAnswer(query: string): Promise<string | null> {
    try {
        const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;

        const response = await fetch(url);
        if (!response.ok) return null;

        const data = await response.json();

        // Check for abstract (main answer)
        if (data.Abstract) {
            return data.Abstract;
        }

        // Check for answer (direct answer)
        if (data.Answer) {
            return data.Answer;
        }

        // Check for related topics
        if (data.RelatedTopics && data.RelatedTopics.length > 0) {
            const topic = data.RelatedTopics[0];
            if (topic.Text) {
                return topic.Text;
            }
        }

        return null;
    } catch (error) {
        console.error('Instant answer error:', error);
        return null;
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { query } = body;

        if (!query || typeof query !== 'string') {
            return NextResponse.json(
                { success: false, error: 'Query is required', results: [] },
                { status: 400 }
            );
        }

        // Get search results and instant answer in parallel
        const [searchResults, instantAnswer] = await Promise.all([
            searchDuckDuckGo(query),
            getInstantAnswer(query),
        ]);

        // Format results for the AI to use
        let summary = '';

        if (instantAnswer) {
            summary = `📚 **Quick Answer:**\n${instantAnswer}\n\n`;
        }

        if (searchResults.length > 0) {
            summary += `🔍 **Search Results:**\n\n`;
            searchResults.forEach((result, index) => {
                summary += `${index + 1}. **${result.title}**\n`;
                summary += `   ${result.snippet}\n`;
                summary += `   🔗 ${result.url}\n\n`;
            });
        }

        if (!summary) {
            summary = `No results found for "${query}". Try rephrasing your search.`;
        }

        return NextResponse.json({
            success: true,
            results: searchResults,
            summary,
            instantAnswer,
        });

    } catch (error) {
        console.error('Search API error:', error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : 'Search failed',
                results: [],
            },
            { status: 500 }
        );
    }
}
