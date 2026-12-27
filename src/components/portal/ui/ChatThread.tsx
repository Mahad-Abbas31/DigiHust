import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MoreHorizontal, Send, Trash2 } from 'lucide-react';

export type ChatMessageKindTone = 'accent' | 'success' | 'warning';

export interface ChatThreadMessage {
  id: string;
  senderName: string;
  senderAvatar?: string | null;
  isOwn: boolean;
  body: string;
  createdAt: string;
  /** Optional first-word category inside the bubble (e.g. Message / Encouragement / Warning). */
  kindLabel?: string;
  kindTone?: ChatMessageKindTone;
  /** Optional read receipt text rendered below own bubbles (e.g. "Read" / "Not read yet"). */
  statusText?: string;
  unread?: boolean;
  onMarkRead?: () => void;
  onDelete?: () => void;
}

export interface ChatThreadProps {
  messages: readonly ChatThreadMessage[];
  /** Changes when switching threads/records so scroll resets cleanly to bottom. */
  threadKey?: string;
  loading?: boolean;
  loadingText?: string;
  emptyText?: string;
  readOnly?: boolean;
  maxHeightClassName?: string;
  /** Controlled composer props (omitted when readOnly). */
  draft?: string;
  onDraftChange?: (next: string) => void;
  onSend?: () => void | boolean | Promise<void | boolean>;
  sending?: boolean;
  error?: string | null;
  placeholder?: string;
  maxLength?: number;
  ariaLabel?: string;
  /** Optional controls above the composer box (e.g. 3-kind segmented toggle). */
  composerTopSlot?: React.ReactNode;
  /** Optional helper/counter row below the composer box. */
  composerFooterSlot?: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getDayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDateDivider(date: Date, now: Date): string {
  const todayKey = getDayKey(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const msgKey = getDayKey(date);
  if (msgKey === todayKey) return 'Today';
  if (msgKey === getDayKey(yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
}

function formatBubbleTime(rawTimestamp: string): string {
  const ms = Date.parse(rawTimestamp);
  if (!Number.isFinite(ms)) return rawTimestamp || '';
  return new Date(ms).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getKindColor(tone?: ChatMessageKindTone): string {
  if (tone === 'warning') return 'var(--p-warning)';
  if (tone === 'success') return 'var(--p-success)';
  return 'var(--portal-accent-text, var(--portal-accent))';
}

const ChatAvatar: React.FC<{ name: string; avatar?: string | null }> = ({ name, avatar }) => {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-semibold leading-none border shrink-0 overflow-hidden mt-0.5"
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        borderColor: 'var(--portal-border)',
        color: 'var(--portal-text-secondary)',
      }}
      aria-hidden="true"
    >
      {avatar && !failed ? (
        <img
          src={avatar}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        getInitials(name)
      )}
    </span>
  );
};

export const ChatThread: React.FC<ChatThreadProps> = ({
  messages,
  threadKey,
  loading = false,
  loadingText = 'Loading messages...',
  emptyText = 'No messages yet.',
  readOnly = false,
  maxHeightClassName = 'max-h-80',
  draft = '',
  onDraftChange,
  onSend,
  sending = false,
  error = null,
  placeholder = 'Write a message...',
  maxLength,
  ariaLabel = 'Message thread',
  composerTopSlot,
  composerFooterSlot,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const openMenuRef = useRef<HTMLDivElement>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const prevLengthRef = useRef<number>(messages.length);
  const prevThreadKeyRef = useRef<string | undefined>(threadKey);

  // Order messages oldest-to-newest so newest renders at the bottom.
  const orderedMessages = useMemo(() => {
    return messages
      .map((msg, idx) => ({ msg, idx, ms: Date.parse(msg.createdAt) }))
      .sort((a, b) => {
        const aValid = Number.isFinite(a.ms);
        const bValid = Number.isFinite(b.ms);
        if (aValid && bValid && a.ms !== b.ms) return a.ms - b.ms;
        return a.idx - b.idx;
      })
      .map((entry) => entry.msg);
  }, [messages]);

  // Scroll to bottom on open, thread change, and when new messages arrive.
  useEffect(() => {
    const el = scrollContainerRef.current;
    const threadChanged = prevThreadKeyRef.current !== threadKey;
    const messageAdded = orderedMessages.length > prevLengthRef.current;

    if (el && (threadChanged || messageAdded || prevLengthRef.current === 0)) {
      requestAnimationFrame(() => {
        el.scrollTop = el.scrollHeight;
      });
    }

    prevThreadKeyRef.current = threadKey;
    prevLengthRef.current = orderedMessages.length;
  }, [orderedMessages.length, threadKey]);

  // Initial scroll to bottom on mount.
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, []);

  // Auto-resize composer textarea up to 4 lines.
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    const maxHeightPx = 96; // ~4 lines
    ta.style.height = `${Math.min(ta.scrollHeight, maxHeightPx)}px`;
    ta.style.overflowY = ta.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
  }, [draft]);

  // Close bubble action menu on Escape or outside click.
  useEffect(() => {
    if (!openMenuId) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null);
    };
    const handleClick = (e: MouseEvent) => {
      if (openMenuRef.current && !openMenuRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClick);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClick);
    };
  }, [openMenuId]);

  const trimmedLength = draft.trim().length;
  const isOverMax = typeof maxLength === 'number' && draft.length > maxLength;
  const canSubmit = !readOnly && !sending && trimmedLength > 0 && !isOverMax && Boolean(onSend);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSubmit || !onSend) return;
    void onSend();
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const now = new Date();
  let lastDayKey: string | null = null;

  return (
    <div className="dh-chat space-y-3" aria-label={ariaLabel}>
      <div
        ref={scrollContainerRef}
        className={`dh-chat__scroll ${maxHeightClassName} overflow-y-auto pr-1 space-y-2.5`}
      >
        {loading && orderedMessages.length === 0 ? (
          <div className="py-6 text-center text-xs" style={{ color: 'var(--portal-text-muted)' }}>
            {loadingText}
          </div>
        ) : orderedMessages.length === 0 ? (
          <div className="py-6 text-center text-xs" style={{ color: 'var(--portal-text-muted)' }}>
            {emptyText}
          </div>
        ) : (
          orderedMessages.map((msg) => {
            const parsedMs = Date.parse(msg.createdAt);
            let dateDividerLabel: string | null = null;
            if (Number.isFinite(parsedMs)) {
              const msgDate = new Date(parsedMs);
              const dayKey = getDayKey(msgDate);
              if (dayKey !== lastDayKey) {
                dateDividerLabel = formatDateDivider(msgDate, now);
                lastDayKey = dayKey;
              }
            }

            const timeLabel = formatBubbleTime(msg.createdAt);
            const menuOpen = openMenuId === msg.id;

            return (
              <React.Fragment key={msg.id}>
                {dateDividerLabel && (
                  <div className="flex items-center justify-center py-1" role="separator">
                    <span
                      className="px-2.5 py-0.5 text-[11px] font-medium rounded-full border"
                      style={{
                        backgroundColor: 'var(--p-surface-subtle)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text-muted)',
                      }}
                    >
                      {dateDividerLabel}
                    </span>
                  </div>
                )}

                <div
                  className={`group flex flex-col ${msg.isOwn ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`flex items-end gap-2 max-w-[78%] ${
                      msg.isOwn ? 'flex-row-reverse' : 'flex-row'
                    }`}
                  >
                    {!msg.isOwn && (
                      <ChatAvatar name={msg.senderName} avatar={msg.senderAvatar} />
                    )}

                    <div className="min-w-0 flex flex-col gap-1">
                      {!msg.isOwn && (
                        <div className="flex items-center gap-1.5 px-1">
                          {msg.unread && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--portal-accent)' }}
                              aria-label="Unread message"
                            />
                          )}
                          <span
                            className="text-xs font-medium truncate"
                            style={{ color: 'var(--portal-text-secondary)' }}
                          >
                            {msg.senderName}
                          </span>
                        </div>
                      )}

                      <div className="relative flex items-start gap-1">
                        <div
                          onClick={msg.unread && msg.onMarkRead ? msg.onMarkRead : undefined}
                          className={`dh-chat__bubble px-3.5 py-2.5 border text-[13px] leading-relaxed ${
                            msg.unread && msg.onMarkRead ? 'cursor-pointer' : ''
                          }`}
                          style={{
                            backgroundColor: msg.isOwn
                              ? 'var(--portal-accent-soft)'
                              : 'var(--p-surface-subtle)',
                            borderColor: msg.isOwn
                              ? 'var(--p-accent-ring, var(--portal-border))'
                              : msg.unread
                                ? 'var(--portal-border-strong, var(--portal-border))'
                                : 'var(--portal-border)',
                            color: 'var(--portal-text)',
                            borderRadius: '14px',
                            ...(msg.isOwn
                              ? { borderBottomRightRadius: '4px' }
                              : { borderBottomLeftRadius: '4px' }),
                          }}
                        >
                          <p className="whitespace-pre-wrap break-words dh-wrap-anywhere m-0">
                            {msg.kindLabel && (
                              <span
                                className="font-semibold mr-1.5"
                                style={{ color: getKindColor(msg.kindTone) }}
                              >
                                {msg.kindLabel}:
                              </span>
                            )}
                            {msg.body}
                          </p>
                          <div className="flex items-center justify-end gap-2 mt-1">
                            {msg.unread && msg.onMarkRead && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  msg.onMarkRead?.();
                                }}
                                className="text-[11px] font-medium hover:underline cursor-pointer"
                                style={{ color: 'var(--portal-accent-text, var(--portal-accent))' }}
                              >
                                Mark as read
                              </button>
                            )}
                            {timeLabel && (
                              <span
                                className="text-[10px] tabular-nums select-none"
                                style={{ color: 'var(--portal-text-muted)' }}
                              >
                                {timeLabel}
                              </span>
                            )}
                          </div>
                        </div>

                        {msg.onDelete && (
                          <div
                            ref={menuOpen ? openMenuRef : undefined}
                            className="relative shrink-0 self-center"
                          >
                            <button
                              type="button"
                              aria-label="Message actions"
                              aria-haspopup="menu"
                              aria-expanded={menuOpen}
                              onClick={() => setOpenMenuId((cur) => (cur === msg.id ? null : msg.id))}
                              className={`dh-chat__menu-btn p-1 rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] ${
                                menuOpen ? 'opacity-100' : ''
                              }`}
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
                            </button>

                            {menuOpen && (
                              <div
                                role="menu"
                                className="absolute right-0 top-full mt-1 z-20 min-w-[110px] border rounded-lg py-1 shadow-md"
                                style={{
                                  backgroundColor: 'var(--portal-surface)',
                                  borderColor: 'var(--portal-border)',
                                  boxShadow: 'var(--p-shadow-menu)',
                                }}
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    msg.onDelete?.();
                                  }}
                                  className="w-full px-3 py-1.5 text-left text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--p-row-hover)]"
                                  style={{ color: 'var(--p-status-danger)' }}
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {msg.isOwn && msg.statusText && (
                        <span
                          className="text-[11px] text-right px-1"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          {msg.statusText}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
      </div>

      {!readOnly && (
        <form onSubmit={handleSubmit} className="space-y-2 pt-1">
          {composerTopSlot}

          <div
            className="flex items-end gap-2 p-2 border rounded-2xl"
            style={{
              backgroundColor: 'var(--portal-input-bg, var(--portal-bg))',
              borderColor: 'var(--portal-border)',
            }}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={draft}
              disabled={sending}
              onChange={(e) => onDraftChange?.(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder={placeholder}
              aria-label={placeholder}
              className="flex-1 min-w-0 bg-transparent px-2 py-1.5 text-[13px] leading-5 resize-none focus:outline-none disabled:opacity-60"
              style={{ color: 'var(--portal-text)' }}
            />

            <button
              type="submit"
              disabled={!canSubmit}
              aria-label={sending ? 'Sending message' : 'Send message'}
              title={sending ? 'Sending...' : 'Send'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {composerFooterSlot}

          {error && (
            <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
};
