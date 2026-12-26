import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Announcement, AnnouncementScope, GroupId } from '../../types';
import { PERMISSIONS } from '../../lib/permissions';
import { PageHeader, Tag, EmptyState, PortalModal } from './ui';

export const AnnouncementsFeed: React.FC = () => {
  const { announcements, currentTier, currentUser, groups, postAnnouncement, deleteAnnouncement, showToast } = useApp();
  const [selectedFilter, setSelectedFilter] = useState<'all' | 'global' | 'group'>('all');
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scope, setScope] = useState<AnnouncementScope>('global');
  const [targetGroupId, setTargetGroupId] = useState<GroupId>('tech');

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-[var(--text-muted)]">Loading...</p>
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

  const insertFormatting = (prefix: string, suffix: string = '') => {
    setBody((prev) => prev + `${prefix}${suffix}`);
  };

  const handlePostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showToast('Enter a title and message.', 'warning');
      return;
    }

    postAnnouncement({
      scope,
      groupId: scope === 'group' ? targetGroupId : undefined,
      title,
      body,
    });

    setTitle('');
    setBody('');
    setPostModalOpen(false);
    showToast('Announcement posted.', 'success');
  };

  const renderRichBody = (text: string) => {
    const lines = text.split('\n');
    return (
      <div className="space-y-2 text-xs sm:text-sm text-[var(--text-body)] leading-relaxed">
        {lines.map((line, idx) => {
          if (line.startsWith('### ')) {
            return (
              <h4 key={idx} className="font-bold text-sm text-[var(--text-heading)] pt-2 pb-1 border-b border-[var(--border-subtle)]">
                {line.replace('### ', '')}
              </h4>
            );
          }
          if (line.startsWith('## ')) {
            return (
              <h3 key={idx} className="font-display font-extrabold text-base text-[var(--text-heading)] pt-3 pb-1 border-b border-[var(--border-subtle)]">
                {line.replace('## ', '')}
              </h3>
            );
          }
          if (line.startsWith('- ') || line.startsWith('* ')) {
            return (
              <div key={idx} className="flex items-start space-x-2 pl-2">
                <span style={{ color: 'var(--portal-text-muted)' }}>•</span>
                <span>{line.replace(/^[-\*]\s+/, '')}</span>
              </div>
            );
          }
          if (line.startsWith('> ')) {
            return (
              <blockquote key={idx} className="pl-3 border-l-2 border-[var(--brand-teal)] italic text-[var(--text-heading)] bg-[var(--bg-page)] py-1.5 rounded-r-xl">
                {line.replace('> ', '')}
              </blockquote>
            );
          }
          if (!line.trim()) {
            return <div key={idx} className="h-1.5" />;
          }
          return <p key={idx}>{line}</p>;
        })}
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <PageHeader
        title="Announcements"
        description="Team updates, deadlines, and squad news."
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
              New announcement
            </button>
          ) : undefined
        }
      />

      <div className="flex items-center space-x-2 border-b pb-3" style={{ borderColor: 'var(--portal-border)' }}>
        {[
          { id: 'all' as const, label: `All (${visibleAnnouncements.length})` },
          { id: 'global' as const, label: 'Everyone' },
          { id: 'group' as const, label: 'Squad' },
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
            title="No announcements yet"
            description="Updates from leads and managers will appear here."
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
                      {ann.scope === 'global' ? 'Everyone' : `${squadObj?.name || 'Squad'}`}
                    </Tag>
                    <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                      {new Date(ann.createdAt || ann.postedAt || Date.now()).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('Delete this announcement? This cannot be undone.')) {
                          deleteAnnouncement(ann.id);
                          showToast('Announcement deleted.', 'info');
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
                  {renderRichBody(ann.body || ann.content || '')}
                </div>

                <div
                  className="text-xs pt-2 border-t"
                  style={{ borderColor: 'var(--portal-border)', color: 'var(--portal-text-muted)' }}
                >
                  Posted by: {ann.postedByName || 'Management'}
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
            New announcement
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
                  Who sees this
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
                      Everyone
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
                    One squad
                  </button>
                </div>
              </div>

              {scope === 'group' && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Squad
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
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Friday design review time"
                  required
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Message
                  </label>
                  {/* Formatting Toolbar */}
                  <div className="flex items-center space-x-1 bg-[var(--bg-page)] px-2 py-1 rounded-lg border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => insertFormatting('**Bold Text**')}
                      title="Bold"
                      className="px-1.5 py-0.5 hover:bg-[var(--bg-surface)] rounded text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('*Italic Text*')}
                      title="Italic"
                      className="px-1.5 py-0.5 hover:bg-[var(--bg-surface)] rounded text-xs italic font-serif text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('\n### Section Heading\n')}
                      title="Heading"
                      className="px-1.5 py-0.5 hover:bg-[var(--bg-surface)] rounded text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      H
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('\n- Key item\n')}
                      title="Bullet List"
                      className="px-1.5 py-0.5 hover:bg-[var(--bg-surface)] rounded text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      &bull;
                    </button>
                    <button
                      type="button"
                      onClick={() => insertFormatting('\n> Important notice\n')}
                      title="Quote Block"
                      className="px-1.5 py-0.5 hover:bg-[var(--bg-surface)] rounded text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                    >
                      &ldquo;&rdquo;
                    </button>
                  </div>
                </div>

                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Write your message..."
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
                  Post
                </button>
              </div>
            </form>
      </PortalModal>

    </div>
  );
};
