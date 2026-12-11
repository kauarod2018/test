import * as cheerio from 'cheerio';
import TurndownService from 'turndown';

export interface WebResearchResult {
  mode: 'url' | 'topic';
  sourceUrl: string;
  title: string;
  markdown: string;
  provider: 'jina-reader' | 'cheerio-turndown' | 'wikipedia-opensearch';
  discoveredLinks: Array<{ title: string; url: string; snippet?: string }>;
}

const turndown = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
});

/**
 * Fetches clean LLM-ready Markdown from any public URL at $0 cost:
 * 1) Tries Jina Reader (https://r.jina.ai/<url>)
 * 2) Falls back to direct fetch + Cheerio cleanup + Turndown HTML->Markdown
 */
export async function fetchUrlAsMarkdown(targetUrl: string): Promise<WebResearchResult> {
  const normalizedUrl = targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`;

  // Tier 1: Jina Reader (free, open-source jina-ai/reader)
  try {
    const jinaRes = await fetch(`https://r.jina.ai/${normalizedUrl}`, {
      headers: {
        Accept: 'text/markdown',
        'User-Agent': 'ASTRALIS-PKM-Researcher/1.0',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (jinaRes.ok) {
      const md = await jinaRes.text();
      if (md.trim().length > 120) {
        const titleMatch = md.match(/^Title:\s*(.+)$/m) || md.match(/^#\s+(.+)$/m);
        const title = titleMatch?.[1]?.trim() || new URL(normalizedUrl).hostname;
        return {
          mode: 'url',
          sourceUrl: normalizedUrl,
          title,
          markdown: md.slice(0, 14000),
          provider: 'jina-reader',
          discoveredLinks: [],
        };
      }
    }
  } catch {
    // Fallback to local Cheerio + Turndown parser
  }

  // Tier 2: Direct fetch + Cheerio + Turndown
  const res = await fetch(normalizedUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; ASTRALIS-PKM-Bot/1.0)',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(9000),
  });

  if (!res.ok) {
    throw new Error(`Falha ao acessar URL (${res.status} ${res.statusText})`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  const title =
    $('meta[property="og:title"]').attr('content') ||
    $('title').text().trim() ||
    new URL(normalizedUrl).hostname;

  $('script, style, nav, footer, header, aside, iframe, noscript, svg').remove();
  const mainHtml = $('main, article, [role="main"]').first().html() || $('body').html() || html;
  const markdown = turndown.turndown(mainHtml).slice(0, 14000);

  return {
    mode: 'url',
    sourceUrl: normalizedUrl,
    title,
    markdown,
    provider: 'cheerio-turndown',
    discoveredLinks: [],
  };
}

/**
 * Zero-cost topic search using Wikipedia / DuckDuckGo public APIs (no API keys required)
 * and extracts the top result via Jina/Cheerio into clean Markdown.
 */
export async function searchTopicFree(query: string): Promise<WebResearchResult> {
  const encoded = encodeURIComponent(query);
  // Try Wikipedia Portuguese/English OpenSearch + Summary API (100% free, open, fast)
  const wikiSearchUrl = `https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encoded}&utf8=&format=json&srlimit=4`;
  let links: Array<{ title: string; url: string; snippet?: string }> = [];

  try {
    const res = await fetch(wikiSearchUrl, { signal: AbortSignal.timeout(7000) });
    if (res.ok) {
      const data = (await res.json()) as {
        query?: { search?: Array<{ title: string; snippet: string }> };
      };
      links = (data.query?.search ?? []).map((item) => ({
        title: item.title,
        url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
        snippet: item.snippet.replace(/<[^>]+>/g, ''),
      }));
    }
  } catch {
    // ignore and try EN Wikipedia
  }

  if (links.length === 0) {
    try {
      const enRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encoded}&utf8=&format=json&srlimit=4`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (enRes.ok) {
        const data = (await enRes.json()) as {
          query?: { search?: Array<{ title: string; snippet: string }> };
        };
        links = (data.query?.search ?? []).map((item) => ({
          title: item.title,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
          snippet: item.snippet.replace(/<[^>]+>/g, ''),
        }));
      }
    } catch {
      // ignore
    }
  }

  if (links.length > 0) {
    try {
      const primary = await fetchUrlAsMarkdown(links[0].url);
      return {
        ...primary,
        mode: 'topic',
        discoveredLinks: links,
      };
    } catch {
      const synthesized = `# Pesquisa Web: ${query}\n\n${links
        .map((l) => `## [${l.title}](${l.url})\n${l.snippet || ''}`)
        .join('\n\n')}`;
      return {
        mode: 'topic',
        sourceUrl: links[0].url,
        title: `Pesquisa: ${query}`,
        markdown: synthesized,
        provider: 'wikipedia-opensearch',
        discoveredLinks: links,
      };
    }
  }

  throw new Error('Nenhum resultado público encontrado para o termo informado. Tente informar uma URL direta.');
}
