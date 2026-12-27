import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Bell } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../../../context/AppContext';
import { isInternUser } from '../../../lib/internTasks';
import { markCertificatesSeen, subscribeSeenCertificates } from '../../../lib/seenCertificates';
import {
  buildBellNotifications,
  formatRelativeNotificationTime,
  markAssignmentsSeen,
  markBellKeysRead,
  markInquiriesSeen,
  subscribeSeenNotifications,
  type BellNotificationItem,
} from '../../../lib/seenNotifications';

const REFRESH_MIN_INTERVAL_MS = 60_000;

export const NotificationBell: React.FC = () => {
  const {
    currentUser,
    currentTier,
    users,
    assignments,
    internTasks,
    announcements,
    certificates,
    leads,
    userNotesByTarget,
    allManagerNotes,
    cloudSyncStatus,
    refreshPortalNotifications,
    markUserNoteRead,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [seenVersion, setSeenVersion] = useState(0);
  const [isTilting, setIsTilting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const prevUnreadCountRef = useRef<number>(0);

  const userId = currentUser?.id || '';

  useEffect(() => {
    const unsubCerts = subscribeSeenCertificates(() => setSeenVersion((v) => v + 1));
    const unsubNotifs = subscribeSeenNotifications(() => setSeenVersion((v) => v + 1));
    return () => {
      unsubCerts();
      unsubNotifs();
    };
  }, []);

  // Refresh notifications/assignments/comments on window focus (throttled to max once per 60s)
  useEffect(() => {
    if (!userId) return;
    const handleFocus = () => {
      void refreshPortalNotifications({ minIntervalMs: REFRESH_MIN_INTERVAL_MS });
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [userId, refreshPortalNotifications]);

  // Initial lazy load when entering portal so counts (including manager read warnings) populate
  useEffect(() => {
    if (!userId) return;
    void refreshPortalNotifications({ minIntervalMs: REFRESH_MIN_INTERVAL_MS });
  }, [userId, refreshPortalNotifications]);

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

  const usersById = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    for (const u of users || []) {
      if (u?.id) map.set(u.id, { id: u.id, name: u.name });
    }
    return map;
  }, [users]);

  const seedIfMissing = cloudSyncStatus !== 'syncing';

  const { items, unreadItems, unreadCount } = useMemo(() => {
    void seenVersion;
    return buildBellNotifications({
      userId,
      tier: currentTier,
      isIntern: isInternUser(currentUser),
      userGroupId: currentUser?.groupId,
      assignments: assignments || [],
      internTasks: internTasks || [],
      announcements: announcements || [],
      certificates: certificates || [],
      leads: leads || [],
      memberNotes: userId ? userNotesByTarget[userId] || [] : [],
      managerNotes: allManagerNotes || [],
      usersById,
      seedIfMissing,
    });
  }, [
    userId,
    currentTier,
    currentUser,
    assignments,
    internTasks,
    announcements,
    certificates,
    leads,
    userNotesByTarget,
    allManagerNotes,
    usersById,
    seedIfMissing,
    seenVersion,
  ]);

  // Play one short bell tilt when unread count goes up
  useEffect(() => {
    const prev = prevUnreadCountRef.current;
    prevUnreadCountRef.current = unreadCount;
    if (unreadCount > prev && unreadCount > 0) {
      setIsTilting(true);
      const timer = window.setTimeout(() => setIsTilting(false), 620);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [unreadCount]);

  // Prefix browser tab title with "(n) " while unread > 0 and restore at 0
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const baseTitle = document.title.replace(/^\(\d+\+?\)\s+/, '');
    document.title = unreadCount > 0 ? `(${unreadCount}) ${baseTitle}` : baseTitle;
    return () => {
      document.title = document.title.replace(/^\(\d+\+?\)\s+/, '');
    };
  }, [unreadCount, location.pathname, location.search]);

  if (!currentUser) return null;

  const hasUnread = unreadCount > 0;
  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount);

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void refreshPortalNotifications({ minIntervalMs: REFRESH_MIN_INTERVAL_MS });
    }
  };

  const handleItemClick = (item: BellNotificationItem) => {
    setOpen(false);
    if (item.isUnread) {
      if (item.actionKind === 'note') {
        void markUserNoteRead(item.targetId);
      } else if (item.actionKind === 'certificate') {
        markCertificatesSeen(userId, [item.targetId]);
      } else if (item.actionKind === 'assignment') {
        markAssignmentsSeen(userId, [item.targetId]);
      } else if (item.actionKind === 'inquiry') {
        markInquiriesSeen(userId, [item.targetId]);
      } else {
        markBellKeysRead(userId, [item.targetId]);
      }
    }
    navigate(item.href);
  };

  const handleMarkAllRead = () => {
    const noteIds: string[] = [];
    const certIds: string[] = [];
    const assignmentIds: string[] = [];
    const inquiryIds: string[] = [];
    const bellKeys: string[] = [];

    for (const item of unreadItems) {
      if (item.actionKind === 'note') noteIds.push(item.targetId);
      else if (item.actionKind === 'certificate') certIds.push(item.targetId);
      else if (item.actionKind === 'assignment') assignmentIds.push(item.targetId);
      else if (item.actionKind === 'inquiry') inquiryIds.push(item.targetId);
      else bellKeys.push(item.targetId);
    }

    for (const noteId of noteIds) {
      void markUserNoteRead(noteId);
    }
    if (certIds.length > 0) markCertificatesSeen(userId, certIds);
    if (assignmentIds.length > 0) markAssignmentsSeen(userId, assignmentIds);
    if (inquiryIds.length > 0) markInquiriesSeen(userId, inquiryIds);
    if (bellKeys.length > 0) markBellKeysRead(userId, bellKeys);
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
        style={{
          color: hasUnread ? 'var(--portal-accent)' : 'var(--portal-text-secondary)',
        }}
      >
        <Bell
          className={`w-[18px] h-[18px] ${isTilting ? 'dh-bell-tilt' : ''}`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        {hasUnread && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-semibold tabular-nums leading-none"
            style={{
              backgroundColor: 'var(--portal-accent)',
              color: 'var(--portal-accent-contrast)',
              border: '1.5px solid var(--p-topbar-bg, var(--portal-surface))',
            }}
          >
            {badgeText}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[92vw] border z-40 overflow-hidden"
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

          {items.length === 0 ? (
            <div
              className="px-4 py-6 text-center text-xs"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              You&apos;re all caught up.
            </div>
          ) : (
            <ul className="max-h-96 overflow-y-auto p-1.5 space-y-1">
              {items.map((item) => {
                const relTime = formatRelativeNotificationTime(item.timestamp);

                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => handleItemClick(item)}
                      className={`w-full text-left px-2.5 py-2 rounded-[8px] hover:bg-[var(--portal-surface-subtle)] transition-colors cursor-pointer flex items-center gap-2.5 ${
                        item.isUnread ? '' : 'opacity-65'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: item.isUnread
                            ? 'var(--portal-accent)'
                            : 'transparent',
                        }}
                      />
                      <span
                        className="text-xs truncate flex-1 min-w-0"
                        style={{
                          color: item.isUnread ? 'var(--portal-text)' : 'var(--portal-text-secondary)',
                          fontWeight: item.isUnread ? 500 : 400,
                        }}
                      >
                        {item.text}
                      </span>
                      {relTime && (
                        <span
                          className="text-[11px] shrink-0 tabular-nums"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          {relTime}
                        </span>
                      )}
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
