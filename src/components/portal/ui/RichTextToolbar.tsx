import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Heading,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
} from 'lucide-react';
import { isSafeLinkUrl, RichTextBody } from '../../../lib/richTextRenderer';

export type RichTextToolId =
  | 'heading'
  | 'bold'
  | 'italic'
  | 'bullet'
  | 'numbered'
  | 'quote'
  | 'link';

export type RichLinePrefix = '### ' | '- ' | '1. ' | '> ';

const DEFAULT_TOOLS: RichTextToolId[] = [
  'heading',
  'bold',
  'italic',
  'bullet',
  'numbered',
  'quote',
  'link',
];

export interface TextEditResult {
  nextValue: string;
  selectionStart: number;
  selectionEnd: number;
}

export function isAllowedRichTextUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return false;
  if (/^mailto:/i.test(trimmed)) {
    return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(trimmed);
  }
  return isSafeLinkUrl(trimmed);
}

/**
 * Wraps the current selection (or inserts empty markers) with ** or *.
 */
export function applyWrapSelection(
  value: string,
  start: number,
  end: number,
  marker: '**' | '*'
): TextEditResult {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const selected = value.slice(safeStart, safeEnd);
  const nextValue = `${value.slice(0, safeStart)}${marker}${selected}${marker}${value.slice(safeEnd)}`;
  const cursorPos = selected
    ? safeStart + marker.length * 2 + selected.length
    : safeStart + marker.length;
  return {
    nextValue,
    selectionStart: cursorPos,
    selectionEnd: cursorPos,
  };
}

/**
 * Toggles a line-level markdown prefix across all selected lines.
 */
export function applyLinePrefixToggle(
  value: string,
  start: number,
  end: number,
  prefix: RichLinePrefix
): TextEditResult {
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const blockStart = value.lastIndexOf('\n', Math.max(0, safeStart - 1)) + 1;
  const nextNewline = value.indexOf('\n', safeEnd);
  const blockEnd = nextNewline === -1 ? value.length : nextNewline;
  const slice = value.slice(blockStart, blockEnd);
  const lines = slice.split('\n');

  const isHeadingToggle = prefix === '### ';
  const isNumberedToggle = prefix === '1. ';
  const matchesPrefix = (line: string) => {
    if (isHeadingToggle) return /^#{1,3}[ \t]+/.test(line);
    if (isNumberedToggle) return /^\d+\.[ \t]+/.test(line);
    return line.startsWith(prefix);
  };

  const targetLines = lines.some((l) => l.length > 0) ? lines.filter((l) => l.length > 0) : lines;
  const shouldRemove = targetLines.every(matchesPrefix);

  let numberIndex = 1;
  const updatedLines = lines.map((line) => {
    if (shouldRemove) {
      if (isHeadingToggle) return line.replace(/^#{1,3}[ \t]+/, '');
      if (isNumberedToggle) return line.replace(/^\d+\.[ \t]+/, '');
      return line.startsWith(prefix) ? line.slice(prefix.length) : line;
    }
    const stripped = line.replace(/^(#{1,3}[ \t]+|>[ \t]?|- |\d+\.[ \t]+)/, '');
    if (isNumberedToggle) {
      const prefixNum = `${numberIndex}. `;
      numberIndex += 1;
      return `${prefixNum}${stripped}`;
    }
    return `${prefix}${stripped}`;
  });

  const nextBlock = updatedLines.join('\n');
  const nextValue = `${value.slice(0, blockStart)}${nextBlock}${value.slice(blockEnd)}`;
  const selectionStart = lines.length === 1 ? blockStart + nextBlock.length : blockStart;
  const selectionEnd = blockStart + nextBlock.length;

  return {
    nextValue,
    selectionStart,
    selectionEnd,
  };
}

/**
 * Wraps the saved selection (or inserts [link text](url)) using the validated URL.
 */
export function applyLinkWrap(
  value: string,
  start: number,
  end: number,
  url: string
): TextEditResult {
  const cleanUrl = url.trim();
  const safeStart = Math.max(0, Math.min(start, value.length));
  const safeEnd = Math.max(safeStart, Math.min(end, value.length));
  const selected = value.slice(safeStart, safeEnd);

  if (selected) {
    const inserted = `[${selected}](${cleanUrl})`;
    const nextValue = `${value.slice(0, safeStart)}${inserted}${value.slice(safeEnd)}`;
    const cursor = safeStart + inserted.length;
    return { nextValue, selectionStart: cursor, selectionEnd: cursor };
  }

  const placeholderLabel = 'link text';
  const inserted = `[${placeholderLabel}](${cleanUrl})`;
  const nextValue = `${value.slice(0, safeStart)}${inserted}${value.slice(safeEnd)}`;
  return {
    nextValue,
    selectionStart: safeStart + 1,
    selectionEnd: safeStart + 1 + placeholderLabel.length,
  };
}

function applyEditToTextarea(
  textarea: HTMLTextAreaElement | null,
  result: TextEditResult,
  onChange: (nextValue: string) => void
) {
  onChange(result.nextValue);
  if (!textarea) return;
  window.requestAnimationFrame(() => {
    textarea.focus();
    textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
  });
}

/**
 * Keyboard shortcut handler (Ctrl/Cmd+B and Ctrl/Cmd+I) for connected textareas.
 */
export function handleRichTextKeyDown(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  textarea: HTMLTextAreaElement | null,
  value: string,
  onChange: (nextValue: string) => void
): boolean {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return false;
  const key = e.key.toLowerCase();
  if (key !== 'b' && key !== 'i') return false;

  e.preventDefault();
  const start = textarea?.selectionStart ?? value.length;
  const end = textarea?.selectionEnd ?? value.length;
  const result = applyWrapSelection(value, start, end, key === 'b' ? '**' : '*');
  applyEditToTextarea(textarea, result, onChange);
  return true;
}

export interface RichTextToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (nextValue: string) => void;
  tools?: RichTextToolId[];
  className?: string;
}

export const RichTextToolbar: React.FC<RichTextToolbarProps> = ({
  textareaRef,
  value,
  onChange,
  tools = DEFAULT_TOOLS,
  className = '',
}) => {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const savedRangeRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const linkContainerRef = useRef<HTMLDivElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!linkOpen) return;
    window.requestAnimationFrame(() => {
      linkInputRef.current?.focus();
    });

    const handleOutside = (event: MouseEvent) => {
      if (linkContainerRef.current && !linkContainerRef.current.contains(event.target as Node)) {
        setLinkOpen(false);
        setLinkError(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        setLinkOpen(false);
        setLinkError(null);
        textareaRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [linkOpen, textareaRef]);

  const handleWrap = (marker: '**' | '*') => {
    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(`${value}${marker}${marker}`);
      return;
    }
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    applyEditToTextarea(textarea, applyWrapSelection(value, start, end, marker), onChange);
  };

  const handlePrefix = (prefix: RichLinePrefix) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      onChange(value ? `${value}\n${prefix}` : prefix);
      return;
    }
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    applyEditToTextarea(textarea, applyLinePrefixToggle(value, start, end, prefix), onChange);
  };

  const openLinkPopover = () => {
    const textarea = textareaRef.current;
    savedRangeRef.current = {
      start: textarea?.selectionStart ?? value.length,
      end: textarea?.selectionEnd ?? value.length,
    };
    setLinkUrl('');
    setLinkError(null);
    setLinkOpen((prev) => !prev);
  };

  const handleInsertLink = () => {
    const trimmed = linkUrl.trim();
    if (!isAllowedRichTextUrl(trimmed)) {
      setLinkError('Enter a valid http://, https://, or mailto: link.');
      return;
    }
    const { start, end } = savedRangeRef.current;
    const result = applyLinkWrap(value, start, end, trimmed);
    setLinkOpen(false);
    setLinkUrl('');
    setLinkError(null);
    applyEditToTextarea(textareaRef.current, result, onChange);
  };

  const toolSet = new Set(tools);
  const btnClass =
    'p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]';

  return (
    <div
      ref={linkContainerRef}
      className={`relative flex items-center space-x-1 bg-[var(--bg-page)] px-2 py-1 rounded-lg border border-[var(--border-subtle)] ${className}`}
    >
      {toolSet.has('heading') && (
        <button
          type="button"
          onClick={() => handlePrefix('### ')}
          title="Heading"
          aria-label="Heading"
          className={btnClass}
        >
          <Heading className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('bold') && (
        <button
          type="button"
          onClick={() => handleWrap('**')}
          title="Bold"
          aria-label="Bold"
          className={btnClass}
        >
          <Bold className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('italic') && (
        <button
          type="button"
          onClick={() => handleWrap('*')}
          title="Italic"
          aria-label="Italic"
          className={btnClass}
        >
          <Italic className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('bullet') && (
        <button
          type="button"
          onClick={() => handlePrefix('- ')}
          title="Bullet list"
          aria-label="Bullet list"
          className={btnClass}
        >
          <List className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('numbered') && (
        <button
          type="button"
          onClick={() => handlePrefix('1. ')}
          title="Numbered list"
          aria-label="Numbered list"
          className={btnClass}
        >
          <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('quote') && (
        <button
          type="button"
          onClick={() => handlePrefix('> ')}
          title="Note"
          aria-label="Note"
          className={btnClass}
        >
          <Quote className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {toolSet.has('link') && (
        <button
          type="button"
          onClick={openLinkPopover}
          title="Insert link"
          aria-label="Insert link"
          aria-expanded={linkOpen}
          className={btnClass}
        >
          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}

      {linkOpen && (
        <div
          role="dialog"
          aria-label="Insert link"
          className="absolute right-0 top-full mt-1.5 z-30 w-72 p-3 rounded-[10px] border space-y-2"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border-strong)',
            boxShadow: 'var(--p-shadow-menu)',
          }}
        >
          <label
            htmlFor="rich-text-link-url"
            className="block text-[13px] font-medium"
            style={{ color: 'var(--portal-text)' }}
          >
            Link URL
          </label>
          <input
            ref={linkInputRef}
            id="rich-text-link-url"
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleInsertLink();
              }
            }}
            placeholder="https://... or mailto:..."
            className="w-full h-9 px-2.5 rounded-[8px] border text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: linkError ? 'var(--p-status-danger)' : 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          />
          {linkError && (
            <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
              {linkError}
            </p>
          )}
          <div className="flex items-center justify-end gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => {
                setLinkOpen(false);
                setLinkError(null);
              }}
              className="px-2.5 h-7 rounded-[6px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)]"
              style={{
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleInsertLink}
              className="px-2.5 h-7 rounded-[6px] text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Add link
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export interface WritePreviewSwitchProps {
  mode: 'write' | 'preview';
  onChange: (mode: 'write' | 'preview') => void;
}

export const WritePreviewSwitch: React.FC<WritePreviewSwitchProps> = ({ mode, onChange }) => (
  <div
    className="inline-flex items-center p-0.5 rounded-[8px] border"
    role="tablist"
    aria-label="Editor mode"
    style={{
      backgroundColor: 'var(--p-surface-subtle)',
      borderColor: 'var(--portal-border)',
    }}
  >
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'write'}
      onClick={() => onChange('write')}
      className="px-3 py-1 rounded-[6px] text-xs font-medium cursor-pointer transition-colors"
      style={{
        backgroundColor: mode === 'write' ? 'var(--portal-surface)' : 'transparent',
        color: mode === 'write' ? 'var(--portal-text)' : 'var(--portal-text-muted)',
      }}
    >
      Write
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'preview'}
      onClick={() => onChange('preview')}
      className="px-3 py-1 rounded-[6px] text-xs font-medium cursor-pointer transition-colors"
      style={{
        backgroundColor: mode === 'preview' ? 'var(--portal-surface)' : 'transparent',
        color: mode === 'preview' ? 'var(--portal-text)' : 'var(--portal-text-muted)',
      }}
    >
      Preview
    </button>
  </div>
);

export interface RichTextPreviewProps {
  text?: string | null;
  emptyMessage?: string;
  className?: string;
}

export const RichTextPreview: React.FC<RichTextPreviewProps> = ({
  text,
  emptyMessage = 'Nothing to preview yet.',
  className = '',
}) => {
  const clean = (text || '').trim();
  if (!clean) {
    return (
      <p className={`text-sm ${className}`} style={{ color: 'var(--portal-text-muted)' }}>
        {emptyMessage}
      </p>
    );
  }
  return <RichTextBody text={clean} className={className} />;
};
