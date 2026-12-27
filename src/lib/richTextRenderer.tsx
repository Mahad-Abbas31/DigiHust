import React from 'react';

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeLinkUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  if (/^mailto:[^\s]+$/i.test(trimmed)) return true;
  return isSafeHttpUrl(trimmed);
}

export type RichInlineToken =
  | { type: 'text'; text: string }
  | { type: 'code'; text: string }
  | { type: 'bold'; children: RichInlineToken[] }
  | { type: 'italic'; children: RichInlineToken[] }
  | { type: 'link'; text: string; url: string }
  | { type: 'image'; alt: string; url: string };

export type RichBlock =
  | { type: 'heading'; level: 1 | 2 | 3; tokens: RichInlineToken[] }
  | { type: 'paragraph'; lines: RichInlineToken[][] }
  | { type: 'list'; ordered: boolean; items: RichInlineToken[][] }
  | { type: 'blockquote'; lines: RichInlineToken[][] }
  | { type: 'code'; language?: string; code: string }
  | { type: 'image'; alt: string; url: string }
  | { type: 'hr' };

/**
 * Parses **bold**, *italic*, `code`, ![alt](https://...), and [label](url) safely.
 * Unmatched markers and unsafe protocols (javascript:, data:) remain literal text.
 */
export function parseRichInlineTokens(input: string): RichInlineToken[] {
  const tokens: RichInlineToken[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf) {
      tokens.push({ type: 'text', text: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    // 1. Inline code: `...`
    if (input[i] === '`') {
      const closeTick = input.indexOf('`', i + 1);
      if (closeTick > i + 1) {
        flushText();
        tokens.push({ type: 'code', text: input.slice(i + 1, closeTick) });
        i = closeTick + 1;
        continue;
      }
      textBuf += '`';
      i += 1;
      continue;
    }

    // 2. Inline image: ![alt](http/https url)
    if (input[i] === '!' && input[i + 1] === '[') {
      const closeBracket = input.indexOf(']', i + 2);
      if (closeBracket >= i + 2 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const alt = input.slice(i + 2, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          if (isSafeHttpUrl(rawUrl)) {
            flushText();
            tokens.push({ type: 'image', alt, url: rawUrl });
            i = closeParen + 1;
            continue;
          }
          // Unsafe image URL stays completely literal text (never fallback to a link)
          textBuf += input.slice(i, closeParen + 1);
          i = closeParen + 1;
          continue;
        }
      }
    }

    // 3. Link: [text](http/https/mailto url)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket > i + 1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          if (isSafeLinkUrl(rawUrl)) {
            flushText();
            tokens.push({ type: 'link', text: label, url: rawUrl });
            i = closeParen + 1;
            continue;
          }
          textBuf += input.slice(i, closeParen + 1);
          i = closeParen + 1;
          continue;
        }
      }
    }

    // 4. Bold: **...**
    if (input.startsWith('**', i)) {
      const closeBold = input.indexOf('**', i + 2);
      if (closeBold > i + 2) {
        flushText();
        const inner = input.slice(i + 2, closeBold);
        tokens.push({ type: 'bold', children: parseRichInlineTokens(inner) });
        i = closeBold + 2;
        continue;
      }
      textBuf += '**';
      i += 2;
      continue;
    }

    // 5. Italic: *...* (must not consume **)
    if (input[i] === '*' && !input.startsWith('**', i)) {
      let searchIdx = i + 1;
      let closeItalic = -1;
      while (searchIdx < input.length) {
        if (input[searchIdx] === '`') {
          const tickEnd = input.indexOf('`', searchIdx + 1);
          if (tickEnd !== -1) {
            searchIdx = tickEnd + 1;
            continue;
          }
        }
        if (input[searchIdx] === '*') {
          if (input.startsWith('**', searchIdx)) {
            searchIdx += 2;
            continue;
          }
          if (searchIdx > i + 1) {
            closeItalic = searchIdx;
            break;
          }
        }
        searchIdx += 1;
      }

      if (closeItalic > i + 1) {
        flushText();
        const inner = input.slice(i + 1, closeItalic);
        tokens.push({ type: 'italic', children: parseRichInlineTokens(inner) });
        i = closeItalic + 1;
        continue;
      }
    }

    textBuf += input[i];
    i += 1;
  }

  flushText();
  return tokens;
}

/**
 * Line-based markdown parser returning React-safe block structures.
 * Never swallows subsequent list lines into preceding headings.
 */
export function parseRichBlocks(rawText?: string | null): RichBlock[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const blocks: RichBlock[] = [];

  let paragraphLines: RichInlineToken[][] = [];
  let listItems: RichInlineToken[][] = [];
  let listOrdered = false;
  let quoteLines: RichInlineToken[][] = [];
  let inCodeBlock = false;
  let codeLanguage = '';
  let codeLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paragraphLines });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', ordered: listOrdered, items: listItems });
      listItems = [];
    }
  };

  const flushQuote = () => {
    if (quoteLines.length > 0) {
      blocks.push({ type: 'blockquote', lines: quoteLines });
      quoteLines = [];
    }
  };

  const flushCode = () => {
    blocks.push({
      type: 'code',
      language: codeLanguage || undefined,
      code: codeLines.join('\n'),
    });
    inCodeBlock = false;
    codeLanguage = '';
    codeLines = [];
  };

  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (const line of rawLines) {
    if (inCodeBlock) {
      if (/^```\s*$/.test(line)) {
        flushCode();
      } else {
        codeLines.push(line);
      }
      continue;
    }

    const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(line);
    if (fenceMatch) {
      flushAll();
      inCodeBlock = true;
      codeLanguage = fenceMatch[1] || '';
      codeLines = [];
      continue;
    }

    if (!line.trim()) {
      flushAll();
      continue;
    }

    if (/^(?:---+|\*\*\*+|___+)\s*$/.test(line.trim())) {
      flushAll();
      blocks.push({ type: 'hr' });
      continue;
    }

    const standaloneImgMatch = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/.exec(line.trim());
    if (standaloneImgMatch) {
      const url = standaloneImgMatch[2].trim();
      if (isSafeHttpUrl(url)) {
        flushAll();
        blocks.push({
          type: 'image',
          alt: standaloneImgMatch[1].trim(),
          url,
        });
        continue;
      }
    }

    const headingMatch = /^(#{1,3})[ \t]+(.+)$/.exec(line);
    if (headingMatch && headingMatch[2].trim()) {
      flushAll();
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length as 1 | 2 | 3,
        tokens: parseRichInlineTokens(headingMatch[2].trim()),
      });
      continue;
    }

    if (line.startsWith('> ') || (quoteLines.length > 0 && line.trim() === '>')) {
      flushParagraph();
      flushList();
      quoteLines.push(parseRichInlineTokens(line.startsWith('> ') ? line.slice(2) : ''));
      continue;
    }

    const bulletMatch = /^[-*][ \t]+(.+)$/.exec(line);
    if (bulletMatch) {
      flushParagraph();
      flushQuote();
      if (listItems.length > 0 && listOrdered) {
        flushList();
      }
      listOrdered = false;
      listItems.push(parseRichInlineTokens(bulletMatch[1]));
      continue;
    }

    const orderedMatch = /^\d+\.[ \t]+(.+)$/.exec(line);
    if (orderedMatch) {
      flushParagraph();
      flushQuote();
      if (listItems.length > 0 && !listOrdered) {
        flushList();
      }
      listOrdered = true;
      listItems.push(parseRichInlineTokens(orderedMatch[1]));
      continue;
    }

    flushList();
    flushQuote();
    paragraphLines.push(parseRichInlineTokens(line));
  }

  if (inCodeBlock) {
    flushCode();
  }
  flushAll();
  return blocks;
}

function renderRichInlineTokens(tokens: RichInlineToken[], keyPrefix: string): React.ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.type === 'text') {
      return <React.Fragment key={key}>{token.text}</React.Fragment>;
    }
    if (token.type === 'code') {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded-md font-mono text-[0.875em]"
          style={{
            backgroundColor: 'var(--bg-subtle, var(--p-surface-subtle))',
            color: 'var(--text-heading, var(--portal-text))',
          }}
        >
          {token.text}
        </code>
      );
    }
    if (token.type === 'bold') {
      return (
        <strong
          key={key}
          className="font-semibold"
          style={{ color: 'var(--text-heading, var(--portal-text))' }}
        >
          {renderRichInlineTokens(token.children, key)}
        </strong>
      );
    }
    if (token.type === 'italic') {
      return (
        <em key={key} className="italic">
          {renderRichInlineTokens(token.children, key)}
        </em>
      );
    }
    if (token.type === 'image') {
      return (
        <img
          key={key}
          src={token.url}
          alt={token.alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="inline-block max-w-full h-auto rounded-xl align-middle"
        />
      );
    }
    const isExternal = /^https?:\/\//i.test(token.url);
    return (
      <a
        key={key}
        href={token.url}
        target={isExternal ? '_blank' : undefined}
        rel={isExternal ? 'noopener noreferrer' : undefined}
        className="underline underline-offset-4 hover:opacity-80"
        style={{ color: 'var(--brand-teal-text, var(--brand-teal, var(--portal-accent)))' }}
      >
        {token.text}
      </a>
    );
  });
}

export interface RichHeadingItem {
  id: string;
  level: 2 | 3;
  text: string;
}

export function slugifyHeading(text: string): string {
  const slug = (text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]+/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/(^-|-$)/g, '');
  return slug || 'section';
}

function tokensToPlainText(tokens: RichInlineToken[]): string {
  return tokens
    .map((token) => {
      if (token.type === 'text' || token.type === 'code') return token.text;
      if (token.type === 'link') return token.text;
      if (token.type === 'image') return token.alt;
      return tokensToPlainText(token.children);
    })
    .join('');
}

function createSlugAllocator() {
  const counts = new Map<string, number>();
  return (text: string): string => {
    const base = slugifyHeading(text);
    const seen = counts.get(base) ?? 0;
    counts.set(base, seen + 1);
    return seen === 0 ? base : `${base}-${seen + 1}`;
  };
}

export function extractRichHeadings(rawText?: string | null): RichHeadingItem[] {
  const blocks = parseRichBlocks(rawText);
  const nextSlug = createSlugAllocator();
  const headings: RichHeadingItem[] = [];

  for (const block of blocks) {
    if (block.type !== 'heading') continue;
    const text = tokensToPlainText(block.tokens).trim();
    if (!text) continue;
    const level: 2 | 3 = block.level === 3 ? 3 : 2;
    headings.push({
      id: nextSlug(text),
      level,
      text,
    });
  }

  return headings;
}

export interface RichTextBodyProps {
  text?: string | null;
  className?: string;
}

/**
 * Pure React markdown renderer (no dangerouslySetInnerHTML, no site-only deps).
 */
export const RichTextBody: React.FC<RichTextBodyProps> = ({ text, className = '' }) => {
  const blocks = parseRichBlocks(text);
  if (blocks.length === 0) return null;

  const nextHeadingSlug = createSlugAllocator();

  return (
    <div
      className={`space-y-5 text-[18px] leading-[1.75] ${className}`}
      style={{ color: 'var(--text-body, var(--portal-text-secondary))' }}
    >
      {blocks.map((block, blockIdx) => {
        if (block.type === 'heading') {
          const headingText = tokensToPlainText(block.tokens).trim();
          const headingId = headingText ? nextHeadingSlug(headingText) : undefined;
          if (block.level === 3) {
            return (
              <h3
                key={`rt-${blockIdx}`}
                id={headingId}
                className="font-heading font-semibold text-xl sm:text-[1.5rem] leading-[1.28] pt-6 scroll-mt-24"
                style={{ color: 'var(--text-heading, var(--portal-text))' }}
              >
                {renderRichInlineTokens(block.tokens, `rt-${blockIdx}-h3`)}
              </h3>
            );
          }
          return (
            <h2
              key={`rt-${blockIdx}`}
              id={headingId}
              className="font-heading font-bold text-[1.625rem] sm:text-[2rem] leading-[1.2] tracking-[-0.015em] pt-8 first:pt-0 scroll-mt-24"
              style={{ color: 'var(--text-heading, var(--portal-text))' }}
            >
              {renderRichInlineTokens(block.tokens, `rt-${blockIdx}-h2`)}
            </h2>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={`rt-${blockIdx}`}
              className="rounded-xl border-l-[3px] px-4 py-3 space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-subtle, var(--p-surface-subtle))',
                borderLeftColor: 'var(--brand-teal, var(--portal-accent))',
                color: 'var(--text-body, var(--portal-text-secondary))',
              }}
            >
              {block.lines.map((lineTokens, lineIdx) => (
                <p key={`rt-${blockIdx}-ql-${lineIdx}`}>
                  {renderRichInlineTokens(lineTokens, `rt-${blockIdx}-ql-${lineIdx}`)}
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'code') {
          return (
            <pre
              key={`rt-${blockIdx}`}
              className="rounded-[14px] border p-4 overflow-x-auto max-w-full font-mono text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--bg-subtle, var(--p-surface-subtle))',
                borderColor: 'var(--border-subtle, var(--portal-border))',
                color: 'var(--text-heading, var(--portal-text))',
              }}
            >
              <code>{block.code}</code>
            </pre>
          );
        }

        if (block.type === 'image') {
          return (
            <figure key={`rt-${blockIdx}`} className="my-6 w-full">
              <img
                src={block.url}
                alt={block.alt}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full max-w-full h-auto rounded-[18px] border block"
                style={{ borderColor: 'var(--border-subtle, var(--portal-border))' }}
              />
              {block.alt && (
                <figcaption
                  className="text-xs mt-2 text-center"
                  style={{ color: 'var(--text-muted, var(--portal-text-muted))' }}
                >
                  {block.alt}
                </figcaption>
              )}
            </figure>
          );
        }

        if (block.type === 'hr') {
          return (
            <hr
              key={`rt-${blockIdx}`}
              className="my-6 border-0 border-t"
              style={{ borderColor: 'var(--border-subtle, var(--portal-border))' }}
            />
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          const listClass = block.ordered
            ? 'list-decimal pl-6 space-y-2'
            : 'list-disc pl-6 space-y-2';
          return (
            <ListTag key={`rt-${blockIdx}`} className={listClass}>
              {block.items.map((itemTokens, itemIdx) => (
                <li key={`rt-${blockIdx}-i-${itemIdx}`} className="leading-[1.75]">
                  {renderRichInlineTokens(itemTokens, `rt-${blockIdx}-i-${itemIdx}`)}
                </li>
              ))}
            </ListTag>
          );
        }

        return (
          <p key={`rt-${blockIdx}`} className="leading-[1.75]">
            {block.lines.map((lineTokens, lineIdx) => (
              <React.Fragment key={`rt-${blockIdx}-l-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderRichInlineTokens(lineTokens, `rt-${blockIdx}-l-${lineIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
