import React, { useState, useRef } from 'react';
import { Bold, Heading, Italic, List, Quote, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Announcement, AnnouncementScope, GroupId } from '../../types';
import { PERMISSIONS } from '../../lib/permissions';
import { AnnouncementBody } from '../../lib/announcementRenderer';
import { PageHeader, Tag, EmptyState, PortalModal } from './ui';

export const AnnouncementsFeed: React.FC = () => {
  const { announcements, currentTier, currentUser, groups, postAnnouncement, deleteAnnouncement, showToast } = useApp();
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'global' | 'group'>('all');
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scope, setScope] = useState<AnnouncementScope>('global');
  const [targetGroupId, setTargetGroupId] = useState<GroupId>('tech');
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-[var(--text-muted)]">Loading announcements...</p>
      </div>
    );
  }

  const canPostGlobal = PERMISSIONS.canPostGlobalAnnouncement(currentTier);
  const canPostGroup = PERMISSIONS.canPostGroupAnnouncement(currentTier, currentUser.groupId);
  const canPostAny = canPostGlobal || canPostGroup;

  const visibleAnnouncements = (announcements || []).filter((ann) => {
    if (!ann) return false;
    if (ann.scope === 'global') return true;
    if (currentTier === 'ceo' || currentTier === 'manager') return true;
    return ann.groupId === currentUser.groupId;
  }).filter((ann) => {
    if (selectedFilter === 'global') return ann.scope === 'global';
    if (selectedFilter === 'group') return ann.scope === 'group';
    return true;
  });

  const wrapSelectionWithMarkers = (marker: '**' | '*') => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      setBody((prev) => `${prev}${marker}${marker}`);
      return;
    }
    const start = textarea.selectionStart ?? body.length;
    const end = textarea.selectionEnd ?? body.length;
    const selected = body.slice(start, end);
    const next = `${body.slice(0, start)}${marker}${selected}${marker}${body.slice(end)}`;
    setBody(next);
    const cursorPos = selected ? start + marker.length * 2 + selected.length : start + marker.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const toggleLinePrefix = (prefix: '### ' | '- ' | '> ') => {
    const textarea = bodyTextareaRef.current;
    if (!textarea) {
      setBody((prev) => (prev ? `${prev}\n${prefix}` : prefix));
      return;
    }
    const start = textarea.selectionStart ?? body.length;
    const end = textarea.selectionEnd ?? body.length;
    const blockStart = body.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const nextNewline = body.indexOf('\n', end);
    const blockEnd = nextNewline === -1 ? body.length : nextNewline;
    const slice = body.slice(blockStart, blockEnd);
    const lines = slice.split('\n');

    const isHeadingToggle = prefix === '### ';
    const matchesPrefix = (line: string) =>
      isHeadingToggle ? /^#{1,3}[ \t]+/.test(line) : line.startsWith(prefix);
    const targetLines = lines.some((l) => l.length > 0) ? lines.filter((l) => l.length > 0) : lines;
    const shouldRemove = targetLines.every(matchesPrefix);

    const updatedLines = lines.map((line) => {
      if (shouldRemove) {
        return isHeadingToggle
          ? line.replace(/^#{1,3}[ \t]+/, '')
          : line.startsWith(prefix)
            ? line.slice(prefix.length)
            : line;
      }
      const stripped = line.replace(/^(#{1,3}[ \t]+|>[ \t]?|- )/, '');
      return `${prefix}${stripped}`;
    });

    const nextBlock = updatedLines.join('\n');
    const nextBody = `${body.slice(0, blockStart)}${nextBlock}${body.slice(blockEnd)}`;
    setBody(nextBody);

    const selStart = lines.length === 1 ? blockStart + nextBlock.length : blockStart;
    const selEnd = blockStart + nextBlock.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(selStart, selEnd);
    });
  };

  const handlePostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast('Please enter both title and announcement body.', 'warning');
      return;
    }

    postAnnouncement({
      scope,
      groupId: scope === 'group' ? targetGroupId : undefined,
      title: title.trim(),
      body: body.trim(),
    });

    setTitle('');
    setBody('');
    setPostModalOpen(false);
    showToast('Announcement posted.', 'success');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Company & Squad Announcements"
        description="Official operational updates, sprint guidelines, and squad directives."
        primaryAction={
          canPostAny ? (
            <button
              type="button"
              onClick={() => setPostModalOpen(true)}
              className="px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Post Announcement
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center space-x-2 border-b pb-3" style={{ borderColor: 'var(--portal-border)' }}>
        {[
          { id: 'all' as const, label: 'All Broadcasts' },
          { id: 'global' as const, label: 'Company-Wide' },
          { id: 'group' as const, label: 'Squad Specific' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSelectedFilter(tab.id)}
            className="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
            style={{
              borderRadius: 'var(--portal-radius-sm)',
              backgroundColor: selectedFilter === tab.id ? 'var(--portal-accent-soft)' : 'transparent',
              color: selectedFilter === tab.id ? 'var(--portal-accent)' : 'var(--portal-text-secondary)',
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {visibleAnnouncements.length === 0 ? (
          <EmptyState
            title="No Announcements Found"
            description="Check back later for official broadcasts from leadership."
          />
        ) : (
          visibleAnnouncements.map((ann) => {
            const squadObj = groups.find(g => g.id === ann.groupId);
            const canDelete = currentTier === 'ceo' || ann.postedBy === currentUser.id;

            return (
              <div
                key={ann.id}
                className="p-5 border dh-portal-card-hover"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  borderRadius: 'var(--portal-radius-md)',
                }}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2.5">
                    <Tag>
                      {ann.scope === 'global' ? 'Company-Wide' : `${squadObj?.name || 'Squad'} Directive`}
                    </Tag>
                    <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                      {new Date(ann.createdAt || ann.postedAt || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('Permanently delete this broadcast?')) {
                          deleteAnnouncement(ann.id);
                          showToast('Announcement deleted from broadcast network.', 'info');
                        }
                      }}
                      className="text-xs font-medium cursor-pointer hover:underline"
                      style={{ color: 'var(--portal-status-danger)' }}
                    >
                      Delete
                    </button>
                  )}
                </div>

                <h3 className="font-semibold text-base mb-2.5" style={{ color: 'var(--portal-text)' }}>
                  {ann.title}
                </h3>

                <div
                  className="p-4 border mb-3"
                  style={{
                    backgroundColor: 'var(--portal-bg)',
                    borderColor: 'var(--portal-border)',
                    borderRadius: 'var(--portal-radius-sm)',
                  }}
                >
                  <AnnouncementBody text={ann.body || ann.content || ''} />
                </div>

                <div
                  className="text-xs pt-2 border-t"
                  style={{ borderColor: 'var(--portal-border)', color: 'var(--portal-text-muted)' }}
                >
                  Broadcasted by: {ann.postedByName || 'Executive Leadership'}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Post Modal */}
      <PortalModal
        open={postModalOpen}
        onClose={() => setPostModalOpen(false)}
        labelledBy="broadcast-announcement-modal-title"
        maxWidthClassName="max-w-lg"
        panelClassName="p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
          <h3
            id="broadcast-announcement-modal-title"
            className="font-display font-extrabold text-lg text-[var(--text-heading)]"
          >
            Broadcast Announcement
          </h3>
          <button
            type="button"
            onClick={() => setPostModalOpen(false)}
            aria-label="Close"
            className="text-[var(--text-muted)] hover:text-[var(--text-heading)] p-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

            <form onSubmit={handlePostSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Scope & Target Audience
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {canPostGlobal && (
                    <button
                      type="button"
                      onClick={() => setScope('global')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        scope === 'global'
                          ? 'bg-[var(--brand-teal)] text-white border-[var(--brand-teal)] shadow-sm'
                          : 'bg-[var(--bg-page)] border-[var(--border-subtle)] text-[var(--text-heading)]'
                      }`}
                    >
                      Global (All Staff)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setScope('group')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      scope === 'group'
                        ? 'bg-[var(--brand-teal)] text-white border-[var(--brand-teal)] shadow-sm'
                        : 'bg-[var(--bg-page)] border-[var(--border-subtle)] text-[var(--text-heading)]'
                    }`}
                  >
                    Specific Squad
                  </button>
                </div>
              </div>

              {scope === 'group' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Select Target Squad
                  </label>
                  <select
                    value={targetGroupId}
                    onChange={(e) => setTargetGroupId(e.target.value as GroupId)}
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Announcement Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Sprint Release & Production Standards"
                  required
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Message Content & Formatting
                  </label>
                  {/* Formatting Toolbar */}
                  <div className="flex items-center space-x-1 bg-[var(--bg-page)] px-2 py-1 rounded-lg border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => toggleLinePrefix('### ')}
                      title="Heading"
                      aria-label="Heading"
                      className="p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                    >
                      <Heading className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => wrapSelectionWithMarkers('**')}
                      title="Bold"
                      aria-label="Bold"
                      className="p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                    >
                      <Bold className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => wrapSelectionWithMarkers('*')}
                      title="Italic"
                      aria-label="Italic"
                      className="p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                    >
                      <Italic className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLinePrefix('- ')}
                      title="Bullet list"
                      aria-label="Bullet list"
                      className="p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                    >
                      <List className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleLinePrefix('> ')}
                      title="Note"
                      aria-label="Note"
                      className="p-1 hover:bg-[var(--bg-surface)] rounded text-[var(--text-muted)] hover:text-[var(--text-heading)] cursor-pointer"
                    >
                      <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <textarea
                  ref={bodyTextareaRef}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your announcement... Use ### Heading, > note, **bold**, *italic*, - bullets, or [text](https://...)."
                  rows={5}
                  required
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none font-mono leading-relaxed"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setPostModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  Broadcast Notice
                </button>
              </div>
            </form>
      </PortalModal>

    </div>
  );
};
