import React from 'react';

export function isSafeHttpUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export type InlineToken =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'link'; text: string; url: string };

/**
 * Parses **bold**, *italic*, and [label](https://...) inline markers safely.
 * Unmatched delimiters and unsafe URLs (e.g. javascript:) stay literal text.
 */
export function parseInlineTokens(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf) {
      tokens.push({ type: 'text', text: textBuf });
      textBuf = '';
    }
  };

  while (i < input.length) {
    // 1. Link syntax: [label](url)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket > i + 1 && input[closeBracket + 1] === '(') {
        const closeParen = input.indexOf(')', closeBracket + 2);
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket);
          const rawUrl = input.slice(closeBracket + 2, closeParen).trim();
          if (isSafeHttpUrl(rawUrl)) {
            flushText();
            tokens.push({ type: 'link', text: label, url: rawUrl });
            i = closeParen + 1;
            continue;
          }
        }
      }
    }

    // 2. Bold syntax: **...**
    if (input.startsWith('**', i)) {
      const closeBold = input.indexOf('**', i + 2);
      if (closeBold > i + 2) {
        flushText();
        const inner = input.slice(i + 2, closeBold);
        tokens.push({ type: 'bold', children: parseInlineTokens(inner) });
        i = closeBold + 2;
        continue;
      }
      textBuf += '**';
      i += 2;
      continue;
    }

    // 3. Italic syntax: *...* (must not match **)
    if (input[i] === '*' && !input.startsWith('**', i)) {
      let searchIdx = i + 1;
      let closeItalic = -1;
      while (searchIdx < input.length) {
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
        tokens.push({ type: 'italic', children: parseInlineTokens(inner) });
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

export type AnnouncementBlock =
  | { type: 'heading'; tokens: InlineToken[] }
  | { type: 'note'; lines: InlineToken[][] }
  | { type: 'paragraph'; lines: InlineToken[][] }
  | { type: 'list'; items: InlineToken[][] };

export function parseAnnouncementBlocks(rawText?: string | null): AnnouncementBlock[] {
  if (!rawText || typeof rawText !== 'string') return [];
  const rawLines = rawText.replace(/\r\n?/g, '\n').split('\n');
  const blocks: AnnouncementBlock[] = [];
  let paragraphLines: InlineToken[][] = [];
  let listItems: InlineToken[][] = [];
  let noteLines: InlineToken[][] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: 'paragraph', lines: paragraphLines });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: 'list', items: listItems });
      listItems = [];
    }
  };

  const flushNote = () => {
    if (noteLines.length > 0) {
      blocks.push({ type: 'note', lines: noteLines });
      noteLines = [];
    }
  };

  for (const line of rawLines) {
    if (!line.trim()) {
      flushParagraph();
      flushList();
      flushNote();
      continue;
    }

    if (line.startsWith('> ') || (noteLines.length > 0 && line === '>')) {
      flushParagraph();
      flushList();
      noteLines.push(parseInlineTokens(line.startsWith('> ') ? line.slice(2) : ''));
      continue;
    }

    const headingMatch = /^(#{1,3})[ \t]+(.+)$/.exec(line);
    if (headingMatch && headingMatch[2].trim()) {
      flushParagraph();
      flushList();
      flushNote();
      blocks.push({ type: 'heading', tokens: parseInlineTokens(headingMatch[2].trim()) });
      continue;
    }

    if (line.startsWith('- ')) {
      flushParagraph();
      flushNote();
      listItems.push(parseInlineTokens(line.slice(2)));
      continue;
    }

    flushList();
    flushNote();
    paragraphLines.push(parseInlineTokens(line));
  }

  flushParagraph();
  flushList();
  flushNote();
  return blocks;
}

function renderInlineTokens(tokens: InlineToken[], keyPrefix: string): React.ReactNode[] {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.type === 'text') {
      return <React.Fragment key={key}>{token.text}</React.Fragment>;
    }
    if (token.type === 'bold') {
      return (
        <strong key={key} className="font-semibold" style={{ color: 'var(--portal-text)' }}>
          {renderInlineTokens(token.children, key)}
        </strong>
      );
    }
    if (token.type === 'italic') {
      return (
        <em key={key} className="italic">
          {renderInlineTokens(token.children, key)}
        </em>
      );
    }
    return (
      <a
        key={key}
        href={token.url}
        target="_blank"
        rel="noopener noreferrer"
        className="underline hover:opacity-80"
        style={{ color: 'var(--portal-accent)' }}
      >
        {token.text}
      </a>
    );
  });
}

export interface AnnouncementBodyProps {
  text?: string | null;
  className?: string;
}

/**
 * Safely converts plain announcement text into React elements without HTML injection.
 */
export const AnnouncementBody: React.FC<AnnouncementBodyProps> = ({ text, className = '' }) => {
  const blocks = parseAnnouncementBlocks(text);
  if (blocks.length === 0) return null;

  return (
    <div
      className={`space-y-2 text-xs sm:text-sm leading-relaxed ${className}`}
      style={{ color: 'var(--portal-text-secondary)' }}
    >
      {blocks.map((block, blockIdx) => {
        if (block.type === 'heading') {
          return (
            <h4
              key={`b-${blockIdx}`}
              className="text-[17px] font-semibold leading-snug pt-1 first:pt-0"
              style={{ color: 'var(--portal-text)' }}
            >
              {renderInlineTokens(block.tokens, `b-${blockIdx}-h`)}
            </h4>
          );
        }

        if (block.type === 'note') {
          return (
            <blockquote
              key={`b-${blockIdx}`}
              className="rounded-lg border-l-[3px] px-3.5 py-2.5 space-y-1"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderLeftColor: 'var(--portal-accent)',
                color: 'var(--portal-text-secondary)',
              }}
            >
              {block.lines.map((lineTokens, lineIdx) => (
                <p key={`b-${blockIdx}-nl-${lineIdx}`}>
                  {renderInlineTokens(lineTokens, `b-${blockIdx}-nl-${lineIdx}`)}
                </p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          return (
            <ul key={`b-${blockIdx}`} className="list-disc pl-5 space-y-1">
              {block.items.map((itemTokens, itemIdx) => (
                <li key={`b-${blockIdx}-i-${itemIdx}`}>
                  {renderInlineTokens(itemTokens, `b-${blockIdx}-i-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`b-${blockIdx}`}>
            {block.lines.map((lineTokens, lineIdx) => (
              <React.Fragment key={`b-${blockIdx}-l-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInlineTokens(lineTokens, `b-${blockIdx}-l-${lineIdx}`)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
