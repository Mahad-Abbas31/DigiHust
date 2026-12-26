import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Bell } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../../context/AppContext';
import {
  getUnseenReleasedCertificates,
  markCertificatesSeen,
  subscribeSeenCertificates,
} from '../../../lib/seenCertificates';
import {
  getUnseenAssignedAssignments,
  markAssignmentsSeen,
  getUnseenNewInquiries,
  markInquiriesSeen,
  subscribeSeenNotifications,
} from '../../../lib/seenNotifications';
import { getUserNoteKindLabel } from '../../../lib/userNotes';

const MAX_BELL_ITEMS = 8;
const NOTES_REFRESH_MIN_INTERVAL_MS = 60_000;

interface BellNotificationItem {
  key: string;
  id: string;
  kind: 'note' | 'certificate' | 'assignment' | 'inquiry';
  title: string;
  subtitle: string;
  timestamp: string;
}

export const NotificationBell: React.FC = () => {
  const {
    currentUser,
    currentTier,
    assignments,
    certificates,
    leads,
    userNotesByTarget,
    cloudSyncStatus,
    loadUserNotes,
    markUserNoteRead,
  } = useApp();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [seenVersion, setSeenVersion] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const isManagement = currentTier === 'ceo' || currentTier === 'manager';
  const userId = currentUser?.id || '';

  useEffect(() => {
    const unsubCerts = subscribeSeenCertificates(() => setSeenVersion((v) => v + 1));
    const unsubNotifs = subscribeSeenNotifications(() => setSeenVersion((v) => v + 1));
    return () => {
      unsubCerts();
      unsubNotifs();
    };
  }, []);

  // Refresh signed-in member's notes on window focus (throttled to max once per 60s)
  useEffect(() => {
    if (isManagement || !userId) return;
    const handleFocus = () => {
      void loadUserNotes(userId, { minIntervalMs: NOTES_REFRESH_MIN_INTERVAL_MS });
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [isManagement, userId, loadUserNotes]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const seedIfMissing = cloudSyncStatus !== 'syncing';

  const { unreadNotes, unseenCerts, unseenAssignments, unseenInquiries, items } = useMemo(() => {
    void seenVersion;
    if (!userId) {
      return {
        unreadNotes: [],
        unseenCerts: [],
        unseenAssignments: [],
        unseenInquiries: [],
        items: [] as BellNotificationItem[],
      };
    }

    if (isManagement) {
      const freshInquiries = getUnseenNewInquiries(userId, leads, { seedIfMissing });
      const mapped: BellNotificationItem[] = freshInquiries.map((lead) => ({
        key: `inquiry-${lead.id}`,
        id: lead.id,
        kind: 'inquiry',
        title: `New inquiry: ${lead.title || lead.clientName}`,
        subtitle: lead.clientCompany || lead.clientName || 'Client inquiry',
        timestamp: lead.createdAt || '',
      }));
      mapped.sort((a, b) => {
        const msA = Date.parse(a.timestamp);
        const msB = Date.parse(b.timestamp);
        return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
      });
      return {
        unreadNotes: [],
        unseenCerts: [],
        unseenAssignments: [],
        unseenInquiries: freshInquiries,
        items: mapped.slice(0, MAX_BELL_ITEMS),
      };
    }

    const myNotes = (userNotesByTarget[userId] || []).filter((n) => !n.readAt);
    const myCerts = getUnseenReleasedCertificates(userId, certificates);
    const myAssignments = getUnseenAssignedAssignments(userId, assignments, { seedIfMissing });

    const combined: BellNotificationItem[] = [
      ...myNotes.map((note) => ({
        key: `note-${note.id}`,
        id: note.id,
        kind: 'note' as const,
        title: `${getUserNoteKindLabel(note.kind)} from ${note.authorName}`,
        subtitle: note.body,
        timestamp: note.createdAt || '',
      })),
      ...myCerts.map((cert) => ({
        key: `cert-${cert.id}`,
        id: cert.id,
        kind: 'certificate' as const,
        title: `New certificate: ${cert.documentTitle || cert.type.replace(/_/g, ' ')}`,
        subtitle: 'Ready to view in Credentials',
        timestamp: cert.releasedAt || cert.issuedDate || '',
      })),
      ...myAssignments.map((asgn) => ({
        key: `asgn-${asgn.id}`,
        id: asgn.id,
        kind: 'assignment' as const,
        title: `Assigned: ${asgn.sanitizedBrief?.title || 'Untitled assignment'}`,
        subtitle: `Due ${asgn.sanitizedBrief?.deadline || 'TBD'}`,
        timestamp: asgn.createdAt || '',
      })),
    ];

    combined.sort((a, b) => {
      const msA = Date.parse(a.timestamp);
      const msB = Date.parse(b.timestamp);
      return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
    });

    return {
      unreadNotes: myNotes,
      unseenCerts: myCerts,
      unseenAssignments: myAssignments,
      unseenInquiries: [],
      items: combined.slice(0, MAX_BELL_ITEMS),
    };
  }, [
    userId,
    isManagement,
    leads,
    userNotesByTarget,
    certificates,
    assignments,
    seedIfMissing,
    seenVersion,
  ]);

  if (!currentUser) return null;

  const hasUnread = items.length > 0;

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !isManagement && userId) {
      void loadUserNotes(userId, { minIntervalMs: NOTES_REFRESH_MIN_INTERVAL_MS });
    }
  };

  const handleItemClick = (item: BellNotificationItem) => {
    setOpen(false);
    if (item.kind === 'note') {
      void markUserNoteRead(item.id);
      navigate('/portal/dashboard#messages-from-management');
      return;
    }
    if (item.kind === 'certificate') {
      markCertificatesSeen(userId, [item.id]);
      navigate('/portal/certificates');
      return;
    }
    if (item.kind === 'assignment') {
      markAssignmentsSeen(userId, [item.id]);
      navigate(`/portal/assignments?id=${encodeURIComponent(item.id)}`);
      return;
    }
    if (item.kind === 'inquiry') {
      markInquiriesSeen(userId, [item.id]);
      navigate('/portal/dashboard?tab=inquiries');
    }
  };

  const handleMarkAllRead = () => {
    if (isManagement) {
      markInquiriesSeen(
        userId,
        unseenInquiries.map((l) => l.id)
      );
      return;
    }
    for (const note of unreadNotes) {
      void markUserNoteRead(note.id);
    }
    markCertificatesSeen(
      userId,
      unseenCerts.map((c) => c.id)
    );
    markAssignmentsSeen(
      userId,
      unseenAssignments.map((a) => a.id)
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={handleToggle}
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
        title="Notifications"
        className="relative w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--portal-surface-subtle)] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
        style={{ color: 'var(--portal-text-secondary)' }}
      >
        <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
        {hasUnread && (
          <span
            className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
            style={{
              backgroundColor: 'var(--portal-accent)',
              border: '1.5px solid var(--p-topbar-bg, var(--portal-surface))',
            }}
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-80 max-w-[90vw] border z-40 overflow-hidden"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
            boxShadow: 'var(--portal-shadow-menu)',
          }}
        >
          <div
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--portal-border)' }}
          >
            <span className="text-xs font-semibold" style={{ color: 'var(--portal-text)' }}>
              Notifications
            </span>
            {hasUnread && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-[11px] font-medium hover:underline cursor-pointer"
                style={{ color: 'var(--portal-accent)' }}
              >
                Mark all as read
              </button>
            )}
          </div>

          {!hasUnread ? (
            <div
              className="px-4 py-6 text-center text-xs"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              You&apos;re all caught up.
            </div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: 'var(--portal-border)' }}>
              {items.map((item) => {
                const parsedMs = Date.parse(item.timestamp);
                const dateText = Number.isFinite(parsedMs)
                  ? new Date(parsedMs).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                    })
                  : '';

                return (
                  <li key={item.key} style={{ borderColor: 'var(--portal-border)' }}>
                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--portal-surface-subtle)] transition-colors cursor-pointer space-y-0.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className="text-xs font-medium line-clamp-1"
                          style={{ color: 'var(--portal-text)' }}
                        >
                          {item.title}
                        </span>
                        {dateText && (
                          <span
                            className="text-[11px] shrink-0"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            {dateText}
                          </span>
                        )}
                      </div>
                      <p
                        className="text-[11px] line-clamp-2"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        {item.subtitle}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
