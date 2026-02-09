import { logger } from '../utils/logger.js';

const log = logger.child('sep-parser');

export interface ParsedArticle {
  title: string;
  author?: string;
  pubDate?: string;
  sections: ArticleSection[];
  bibliography?: string[];
}

export interface ArticleSection {
  heading: string;
  level: number;
  anchor?: string;
  content: string;
  subsections: ArticleSection[];
}

export function parseSEPArticle(html: string): ParsedArticle {
  const titleMatch = html.match(/<h1[^>]*>([^<]+)<\/h1>/i);
  const title = titleMatch?.[1]?.trim() || 'Unknown Title';

  const authorMatch = html.match(/author(?:s)?[:\s]+([^<\n]+)/i);
  const author = authorMatch?.[1]?.trim();

  const mainContentMatch = html.match(/<div[^>]*id=["']?(?:main-text|aueditable|content)["']?[^>]*>([\s\S]*?)<\/div>\s*(?:<div|<footer|$)/i);
  const mainContent = mainContentMatch?.[1] || html;

  const sections = parseSections(mainContent);

  const bibMatch = html.match(/<h[23][^>]*>(?:Bibliography|References)<\/h[23]>([\s\S]*?)(?:<h[23]|<footer|$)/i);
  const bibliography = bibMatch ? extractBibliography(bibMatch[1]) : undefined;

  log.debug(`Parsed article: ${title}, ${sections.length} sections`);

  return {
    title,
    author,
    sections,
    bibliography,
  };
}

function parseSections(html: string): ArticleSection[] {
  const sections: ArticleSection[] = [];
  
  const headingRegex = /<h([23])(?:\s+id=["']([^"']+)["'])?[^>]*>([^<]+)<\/h\1>/gi;
  const matches = [...html.matchAll(headingRegex)];
  
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const level = parseInt(match[1], 10);
    const anchor = match[2];
    const heading = match[3].trim();
    
    const startIdx = match.index! + match[0].length;
    const endIdx = i + 1 < matches.length ? matches[i + 1].index! : html.length;
    const rawContent = html.slice(startIdx, endIdx);
    
    const content = stripHtml(rawContent).trim();
    
    if (content.length > 0) {
      sections.push({
        heading,
        level,
        anchor,
        content,
        subsections: [],
      });
    }
  }

  return organizeSections(sections);
}

function organizeSections(sections: ArticleSection[]): ArticleSection[] {
  const result: ArticleSection[] = [];
  let currentH2: ArticleSection | null = null;

  for (const section of sections) {
    if (section.level === 2) {
      currentH2 = { ...section, subsections: [] };
      result.push(currentH2);
    } else if (section.level === 3 && currentH2) {
      currentH2.subsections.push(section);
    } else {
      result.push(section);
    }
  }

  return result;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num, 10)))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBibliography(html: string): string[] {
  const entries: string[] = [];
  
  const itemRegex = /<li[^>]*>([\s\S]*?)<\/li>|<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match: RegExpExecArray | null = itemRegex.exec(html);
  
  while (match !== null) {
    const text = stripHtml(match[1] || match[2]).trim();
    if (text.length > 20) {
      entries.push(text);
    }
    match = itemRegex.exec(html);
  }
  
  return entries;
}

export function buildHeadingPath(sections: ArticleSection[], sectionIndex: number): string {
  const section = sections[sectionIndex];
  return section?.heading || 'Unknown Section';
}
