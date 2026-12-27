import React, { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { ForcePasswordReset } from './ForcePasswordReset';
import { resolvePortalTab, type PortalDashboardTabId } from '../../lib/portalNavigation';
import { getChecklistProgress } from '../../lib/checklistProgress';
import {
  getUnseenReleasedCertificates,
  markCertificatesSeen,
  subscribeSeenCertificates,
} from '../../lib/seenCertificates';
import { getUserNoteKindLabel, getUserNoteBadgeStyle } from '../../lib/userNotes';
import { AnnouncementBody } from '../../lib/announcementRenderer';
import { User } from '../../types';
import { PageHeader, Tag, StatusText, IdCell, EmptyState, PortalProgressBar } from './ui';

import { PeopleDirectory } from '../dashboard/PeopleManagement/PeopleDirectory';
import { UserProfileDrawer } from '../dashboard/PeopleManagement/UserProfileDrawer';
import { SquadMatrixView } from '../dashboard/PeopleManagement/SquadMatrixView';
import { PeopleAnalyticsView } from '../dashboard/PeopleManagement/PeopleAnalyticsView';
import { QuickInviteModal } from '../dashboard/PeopleManagement/QuickInviteModal';
import { InboundLeadsManager } from './InboundLeadsManager';
import { InquiriesAndSprintsView } from './InquiriesAndSprintsView';
import { MigrationAdminView } from './MigrationAdminView';
import { BoxesLoader } from '../ui/BoxesLoader';

export const PortalDashboard: React.FC = () => {
  const { 
    currentUser, currentTier, users, groups, assignments, 
    announcements, leads, certificates,
    userNotesByTarget, loadUserNotes, markUserNoteRead
  } = useApp();

  const isManagement = currentTier === 'ceo' || currentTier === 'manager';

  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTabParam =
    location.pathname === '/portal/migration' ? 'migration' : searchParams.get('tab');

  const resolvedTab = resolvePortalTab(rawTabParam, currentTier, currentUser);
  const mgmtTab: PortalDashboardTabId = resolvedTab.tab;

  const setMgmtTab = (nextTab: PortalDashboardTabId) => {
    if (nextTab === 'overview') {
      setSearchParams({}, { replace: false });
      return;
    }
    setSearchParams({ tab: nextTab });
  };

  useEffect(() => {
    if (!currentUser) return;
    if (location.pathname !== '/portal/migration' && resolvedTab.shouldReplaceUrl) {
      setSearchParams({}, { replace: true });
    }
  }, [currentUser, location.pathname, resolvedTab.shouldReplaceUrl, setSearchParams]);
  
  // Staff / Specialist / Intern Tab State
  const [staffTab, setStaffTab] = useState<'my_sprints' | 'my_tasks' | 'my_documents' | 'my_squad' | 'broadcasts'>('my_sprints');
  
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 flex flex-col items-center justify-center text-center">
        <BoxesLoader size={32} />
        <p className="text-xs font-semibold text-[var(--text-muted)] mt-4">Loading workspace...</p>
      </div>
    );
  }

  // If the user must change password on first login
  if (currentUser.forcePasswordChange) {
    return <ForcePasswordReset />;
  }

  const pendingLeadsCount = (leads || []).filter((l) => l.status === 'new_lead' || l.status === 'lead').length;

  // Filter assignments based on 4-Tier Access Matrix
  const visibleAssignments = (assignments || []).filter((asgn) => {
    if (!asgn) return false;
    if (isManagement) return true;
    if (currentTier === 'group_leader') return asgn.assignedLeaderId === currentUser.id || asgn.squad === currentUser.groupId;
    return (asgn.assignedMemberIds || []).includes(currentUser.id);
  });

  // Calculate Operational Metrics
  const activeAssignmentsCount = visibleAssignments.filter(
    (a) => a.status !== 'completed' && a.status !== 'paid'
  ).length;

  // Staff Specific Metrics (real checklist progress across active assignments)
  const activeMemberAssignments = visibleAssignments.filter(
    (a) => a.status !== 'completed' && a.status !== 'paid'
  );
  const memberChecklistTotals = activeMemberAssignments.reduce(
    (acc, asgn) => {
      const p = getChecklistProgress(asgn);
      acc.done += p.done;
      acc.total += p.total;
      return acc;
    },
    { done: 0, total: 0 }
  );
  const mySubTasks = activeMemberAssignments.flatMap((a) =>
    (a.subTasks || []).map((st) => ({
      ...st,
      assignmentTitle: a.sanitizedBrief.title,
      assignmentId: a.id,
      squad: a.squad,
      deadline: a.sanitizedBrief.deadline,
    }))
  );
  const myCompletedTasksCount = memberChecklistTotals.done;
  const mySquad = groups.find(g => g.id === currentUser.groupId);
  const myLeader = users.find(u => (u.groupId === currentUser.groupId && u.role === 'group_leader') || u.id === mySquad?.leaderId);
  const [seenCertVersion, setSeenCertVersion] = useState(0);
  const [showAllMemberNotes, setShowAllMemberNotes] = useState(false);

  useEffect(() => subscribeSeenCertificates(() => setSeenCertVersion((v) => v + 1)), []);

  useEffect(() => {
    if (!isManagement && currentUser?.id) {
      void loadUserNotes(currentUser.id, { minIntervalMs: 60000 });
    }
  }, [isManagement, currentUser?.id, loadUserNotes]);

  const memberNotes = !isManagement && currentUser?.id
    ? (userNotesByTarget[currentUser.id] || [])
    : [];
  const visibleMemberNotes = showAllMemberNotes ? memberNotes : memberNotes.slice(0, 5);

  const myAllCerts = (certificates || []).filter(c => c.memberId === currentUser.id);
  const myReleasedCerts = myAllCerts.filter(c => !c.isLocked);
  const myLockedCerts = myAllCerts.filter(c => c.isLocked && !c.isHidden);
  const unseenReleasedCerts =
    !isManagement && seenCertVersion >= 0
      ? getUnseenReleasedCertificates(currentUser.id, certificates)
      : [];

  if (isManagement && mgmtTab === 'inquiries') {
    return <InquiriesAndSprintsView />;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title={`Welcome back, ${currentUser.name}`}
        description={`${currentUser.title} · ${mySquad ? mySquad.name : 'DigiHust Operations'}`}
        primaryAction={
          isManagement ? (
            <button
              type="button"
              onClick={() => setIsInviteOpen(true)}
              className="inline-flex items-center px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Invite Talent
            </button>
          ) : undefined
        }
      />

      {/* ── EXECUTIVE MANAGEMENT VIEW (CEO & MANAGERS) ── */}
      {isManagement ? (
        <>
          {/* Executive Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              onClick={() => setMgmtTab('leads')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Client Inquiries
              </span>
              <div className="font-semibold text-xl mt-1" style={{ color: 'var(--portal-text)' }}>
                {leads.length}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                {pendingLeadsCount > 0 ? `${pendingLeadsCount} new unreviewed` : 'Inbound project intakes'}
              </p>
            </div>

            <div
              onClick={() => setMgmtTab('squads')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Specialist Squads
              </span>
              <div className="font-semibold text-xl mt-1" style={{ color: 'var(--portal-text)' }}>
                {groups.length}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Technical & creative divisions
              </p>
            </div>

            <div
              onClick={() => setMgmtTab('sprints')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Active Sprints
              </span>
              <div className="font-semibold text-xl mt-1" style={{ color: 'var(--portal-text)' }}>
                {activeAssignmentsCount}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Coordinated squad deliveries
              </p>
            </div>

            <div
              onClick={() => setMgmtTab('directory')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Verified Staff
              </span>
              <div className="font-semibold text-xl mt-1" style={{ color: 'var(--portal-text)' }}>
                {users.length}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Active member identities
              </p>
            </div>
          </div>

          {/* Executive Tab Panels */}
          <div className="min-h-[400px]">
            {mgmtTab === 'leads' && <InboundLeadsManager />}

            {(mgmtTab === 'overview' || mgmtTab === 'directory') && (
              <PeopleDirectory
                onSelectUser={(u) => setSelectedUser(u)}
                onOpenQuickInvite={() => setIsInviteOpen(true)}
              />
            )}

            {mgmtTab === 'squads' && (
              <SquadMatrixView onSelectUser={(u) => setSelectedUser(u)} />
            )}

            {mgmtTab === 'analytics' && (
              <PeopleAnalyticsView onSelectUser={(u) => setSelectedUser(u)} />
            )}

            {mgmtTab === 'sprints' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                      Current Sprint Assignments
                    </h3>
                    <Link to="/portal/assignments" className="text-xs font-medium hover:underline" style={{ color: 'var(--portal-accent)' }}>
                      View All
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {visibleAssignments.length === 0 ? (
                      <EmptyState
                        title="No Active Assignments"
                        description="No active sprint assignments exist."
                      />
                    ) : (
                      visibleAssignments.map((asgn) => {
                        const squadObj = groups.find(g => g.id === asgn.squad);
                        const progress = getChecklistProgress(asgn);
                        return (
                          <Link
                            key={asgn.id}
                            to={`/portal/assignments?id=${encodeURIComponent(asgn.id)}`}
                            className="block p-4 border cursor-pointer dh-portal-card-hover"
                            style={{
                              backgroundColor: 'var(--portal-surface)',
                              borderColor: 'var(--portal-border)',
                              borderRadius: 'var(--portal-radius-md)',
                            }}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                                {squadObj?.name.split('&')[0] || asgn.squad}
                              </span>
                              <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                                Due: {asgn.sanitizedBrief.deadline}
                              </span>
                            </div>
                            <h4 className="font-semibold text-sm mb-1" style={{ color: 'var(--portal-text)' }}>
                              {asgn.sanitizedBrief.title}
                            </h4>
                            <p className="text-xs line-clamp-1 mb-2.5" style={{ color: 'var(--portal-text-muted)' }}>
                              {asgn.sanitizedBrief.scope}
                            </p>
                            {progress.total > 0 && (
                              <div className="mb-2.5 space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span style={{ color: 'var(--portal-text-secondary)' }}>Checklist</span>
                                  <span className="font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                                    {progress.done}/{progress.total}
                                  </span>
                                </div>
                                <PortalProgressBar
                                  value={progress.percent}
                                  label={`${asgn.sanitizedBrief.title} checklist progress`}
                                />
                              </div>
                            )}
                            <div
                              className="flex items-center justify-between text-xs pt-2 border-t"
                              style={{ borderColor: 'var(--portal-border)', color: 'var(--portal-text-muted)' }}
                            >
                              <span>Lead: {asgn.assignedLeaderName || 'Direct Management'}</span>
                              <span style={{ color: 'var(--portal-accent)' }}>Open Workspace</span>
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                      Latest Announcements
                    </h3>
                    <Link to="/portal/announcements" className="text-xs font-medium hover:underline" style={{ color: 'var(--portal-accent)' }}>
                      View All
                    </Link>
                  </div>

                  <div className="space-y-3">
                    {announcements.length === 0 ? (
                      <EmptyState title="No announcements posted yet." />
                    ) : (
                      announcements.slice(0, 3).map((ann) => (
                        <div
                          key={ann.id}
                          className="p-4 border space-y-1.5 dh-portal-card-hover"
                          style={{
                            backgroundColor: 'var(--portal-surface)',
                            borderColor: 'var(--portal-border)',
                            borderRadius: 'var(--portal-radius-md)',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <Tag>{ann.scope === 'group' ? 'Squad' : 'Global'}</Tag>
                            <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                              {ann.postedAt ? new Date(ann.postedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Recent'}
                            </span>
                          </div>
                          <h5 className="font-semibold text-xs" style={{ color: 'var(--portal-text)' }}>{ann.title}</h5>
                          <div className="line-clamp-2">
                            <AnnouncementBody text={ann.content || ann.body || ''} className="!text-xs" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {mgmtTab === 'migration' && <MigrationAdminView />}
          </div>
        </>
      ) : (
        /* ── CONFIDENTIAL SPECIALIST & INTERN PORTAL OVERVIEW ── */
        <>
          {unseenReleasedCerts.length > 0 && (
            <div
              role="status"
              className="p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-accent)',
                borderRadius: 'var(--portal-radius-md)',
              }}
            >
              <p className="text-xs sm:text-sm font-medium" style={{ color: 'var(--portal-text)' }}>
                {unseenReleasedCerts.length === 1
                  ? `You have a new certificate: ${
                      unseenReleasedCerts[0].documentTitle ||
                      unseenReleasedCerts[0].type.replace(/_/g, ' ')
                    }.`
                  : `You have ${unseenReleasedCerts.length} new certificates, including ${
                      unseenReleasedCerts[0].documentTitle ||
                      unseenReleasedCerts[0].type.replace(/_/g, ' ')
                    }.`}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to="/portal/certificates"
                  onClick={() =>
                    markCertificatesSeen(
                      currentUser.id,
                      unseenReleasedCerts.map((c) => c.id)
                    )
                  }
                  className="px-3 py-1.5 text-xs font-medium"
                  style={{
                    borderRadius: 'var(--portal-radius-sm)',
                    backgroundColor: 'var(--portal-accent)',
                    color: 'var(--portal-accent-contrast)',
                  }}
                >
                  View certificate
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    markCertificatesSeen(
                      currentUser.id,
                      unseenReleasedCerts.map((c) => c.id)
                    )
                  }
                  className="px-2.5 py-1.5 border text-xs font-medium cursor-pointer"
                  style={{
                    borderRadius: 'var(--portal-radius-sm)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text-secondary)',
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {/* Personal Key Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              onClick={() => setStaffTab('my_squad')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                My Squad
              </span>
              <div className="font-semibold text-lg truncate mt-1" style={{ color: 'var(--portal-text)' }} title={mySquad?.name}>
                {mySquad ? mySquad.name.split('&')[0] : 'Operations'}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                {mySquad ? 'Domain Division' : 'General Roster'}
              </p>
            </div>

            <div
              onClick={() => setStaffTab('my_sprints')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                My Projects
              </span>
              <div className="font-semibold text-xl mt-1" style={{ color: 'var(--portal-text)' }}>
                {visibleAssignments.length}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                Active sprint engagements
              </p>
            </div>

            <div
              onClick={() => setStaffTab('my_tasks')}
              className="p-4 border cursor-pointer select-none dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Steps done
              </span>
              <div className="font-semibold text-xl mt-1 tabular-nums" style={{ color: 'var(--portal-text)' }}>
                {memberChecklistTotals.done} / {memberChecklistTotals.total}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                {memberChecklistTotals.total === 0
                  ? 'No steps yet'
                  : `${activeMemberAssignments.length} ${activeMemberAssignments.length === 1 ? 'assignment' : 'assignments'}`}
              </p>
            </div>

            <Link
              to="/portal/certificates"
              className="p-4 border cursor-pointer select-none dh-portal-card-hover block"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <span className="text-xs font-medium block" style={{ color: 'var(--portal-text-muted)' }}>
                Credentials
              </span>
              <div className="font-semibold text-xl mt-1 tabular-nums" style={{ color: 'var(--portal-text)' }}>
                {myReleasedCerts.length}
              </div>
              <p className="text-xs mt-1" style={{ color: 'var(--portal-text-muted)' }}>
                {myReleasedCerts.length > 0 ? `${myReleasedCerts.length} released` : 'View offer letters & certificates'}
              </p>
            </Link>
          </div>

          {/* Specialist Tab Panels */}
          {!isManagement && memberNotes.length > 0 && (
            <section
              id="messages-from-management"
              aria-label="Messages from management"
              className="p-5 border space-y-3"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                  Messages from management
                </h3>
                {memberNotes.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setShowAllMemberNotes((prev) => !prev)}
                    className="text-xs font-medium hover:underline cursor-pointer"
                    style={{ color: 'var(--portal-accent)' }}
                  >
                    {showAllMemberNotes ? 'Show fewer' : 'Show all'}
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {visibleMemberNotes.map((note) => {
                  const kindStyle = getUserNoteBadgeStyle(note.kind);
                  const isUnread = !note.readAt;
                  const parsedMs = Date.parse(note.createdAt);
                  const dateText = Number.isFinite(parsedMs)
                    ? new Date(parsedMs).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : note.createdAt;

                  return (
                    <div
                      key={note.id}
                      onClick={() => {
                        if (isUnread) void markUserNoteRead(note.id);
                      }}
                      className={`p-3.5 border space-y-1.5 ${isUnread ? 'cursor-pointer' : ''}`}
                      style={{
                        backgroundColor: 'var(--portal-bg)',
                        borderColor: isUnread ? 'var(--portal-border-strong, var(--portal-border))' : 'var(--portal-border)',
                        borderRadius: 'var(--portal-radius-sm)',
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {isUnread && (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--portal-accent)' }}
                              aria-label="Unread message"
                            />
                          )}
                          <span
                            className="px-2 py-0.5 text-[11px] font-medium border"
                            style={{
                              borderRadius: '9999px',
                              backgroundColor: kindStyle.backgroundColor,
                              color: kindStyle.color,
                              borderColor: kindStyle.borderColor,
                            }}
                          >
                            {getUserNoteKindLabel(note.kind)}
                          </span>
                          <span className="font-semibold" style={{ color: 'var(--portal-text)' }}>
                            {note.authorName}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                            {dateText}
                          </span>
                        </div>

                        {isUnread && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void markUserNoteRead(note.id);
                            }}
                            className="text-[11px] font-medium hover:underline cursor-pointer shrink-0"
                            style={{ color: 'var(--portal-accent)' }}
                          >
                            Mark as read
                          </button>
                        )}
                      </div>

                      <p
                        className="text-xs leading-relaxed whitespace-pre-wrap break-words"
                        style={{ color: 'var(--portal-text-secondary)' }}
                      >
                        {note.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="min-h-[400px]">
            {/* Panel 1: My Current Assignments */}
            {staffTab === 'my_sprints' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                    Your Active Project Deliverables
                  </h3>
                  <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                    {visibleAssignments.length} Assigned Project(s)
                  </span>
                </div>

                {visibleAssignments.length === 0 ? (
                  <EmptyState
                    title="No Active Assignments"
                    description="When Management dispatches a new assignment, it will appear here with your task brief and deadlines."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {visibleAssignments.map((asgn) => {
                      const squadObj = groups.find(g => g.id === asgn.squad);
                      const progress = getChecklistProgress(asgn);
                      return (
                        <div
                          key={asgn.id}
                          className="p-5 border space-y-4 flex flex-col justify-between dh-portal-card-hover"
                          style={{
                            backgroundColor: 'var(--portal-surface)',
                            borderColor: 'var(--portal-border)',
                            borderRadius: 'var(--portal-radius-md)',
                          }}
                        >
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                                {squadObj?.name || asgn.squad}
                              </span>
                              <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                                Deadline: {asgn.sanitizedBrief.deadline}
                              </span>
                            </div>

                            <h4 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                              {asgn.sanitizedBrief.title}
                            </h4>
                            <p className="text-xs line-clamp-2 leading-relaxed" style={{ color: 'var(--portal-text-secondary)' }}>
                              {asgn.sanitizedBrief.scope}
                            </p>
                            {progress.total > 0 && (
                              <div className="pt-1 space-y-1">
                                <div className="flex items-center justify-between text-[11px]">
                                  <span style={{ color: 'var(--portal-text-secondary)' }}>Checklist</span>
                                  <span className="font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                                    {progress.done}/{progress.total}
                                  </span>
                                </div>
                                <PortalProgressBar
                                  value={progress.percent}
                                  label={`${asgn.sanitizedBrief.title} checklist progress`}
                                />
                              </div>
                            )}
                          </div>

                          <div
                            className="pt-3 border-t flex items-center justify-between"
                            style={{ borderColor: 'var(--portal-border)' }}
                          >
                            <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                              Lead: {asgn.assignedLeaderName || 'Direct Management'}
                            </div>
                            <Link
                              to={`/portal/assignments?id=${encodeURIComponent(asgn.id)}`}
                              className="px-3 py-1.5 text-xs font-medium"
                              style={{
                                borderRadius: 'var(--portal-radius-sm)',
                                backgroundColor: 'var(--portal-accent)',
                                color: 'var(--portal-accent-contrast)',
                              }}
                            >
                              Open Brief & Files
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Panel 2: My Action Tasks & Checklist */}
            {staffTab === 'my_tasks' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                    Your Sprint Sub-Tasks & Checklists
                  </h3>
                  <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                    {myCompletedTasksCount} of {mySubTasks.length} Completed
                  </span>
                </div>

                {mySubTasks.length === 0 ? (
                  <EmptyState
                    title="All Tasks Clear"
                    description="You have no pending sub-tasks assigned at this moment."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {mySubTasks.map((task) => (
                      <div
                        key={task.id}
                        className="p-4 border flex items-center justify-between gap-4 dh-portal-card-hover"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: 'var(--portal-radius-md)',
                        }}
                      >
                        <div>
                          <div className="font-medium text-sm" style={{ color: 'var(--portal-text)' }}>
                            {task.title}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                            Project: {task.assignmentTitle} · Due: {task.dueDate || task.deadline}
                          </div>
                        </div>

                        <StatusText
                          label={task.status === 'completed' ? 'Completed' : 'In Progress'}
                          tone={task.status === 'completed' ? 'active' : 'locked'}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Panel 3: Download Offer Letters & Certificates */}
            {staffTab === 'my_documents' && (
              <div className="space-y-6">
                <div
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b"
                  style={{ borderColor: 'var(--portal-border)' }}
                >
                  <div>
                    <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                      Offer Letters & Certificates
                    </h3>
                    <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                      Official credentials issued by DigiHust Management.
                    </p>
                  </div>
                  <Link
                    to="/portal/certificates"
                    className="self-start sm:self-auto text-xs font-medium hover:underline"
                    style={{ color: 'var(--portal-accent)' }}
                  >
                    Full Credentials Vault
                  </Link>
                </div>

                {myAllCerts.length === 0 ? (
                  <EmptyState
                    title="No Documents Issued Yet"
                    description="Once DigiHust Management releases your official documents, they will appear here."
                  />
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {myReleasedCerts.map((cert) => (
                        <div
                          key={cert.id}
                          className="p-5 border space-y-4 flex flex-col justify-between dh-portal-card-hover"
                          style={{
                            backgroundColor: 'var(--portal-surface)',
                            borderColor: 'var(--portal-border)',
                            borderRadius: 'var(--portal-radius-md)',
                          }}
                        >
                          <div className="space-y-2.5">
                            <div className="flex items-center justify-between">
                              <StatusText label="Released" tone="active" />
                              <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                                Issued: {cert.issuedDate}
                              </span>
                            </div>

                            <div>
                              <h4 className="font-semibold text-base mb-1" style={{ color: 'var(--portal-text)' }}>
                                {cert.documentTitle || cert.type.replace('_', ' ')}
                              </h4>
                              <p className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                                Role: {cert.roleTitle} · {cert.durationText || 'Verified Period'}
                              </p>
                              <div className="mt-1">
                                <IdCell value={cert.memberDghId || currentUser.memberId || 'DGH2600001'} />
                              </div>
                            </div>
                          </div>

                          <div className="pt-3 border-t" style={{ borderColor: 'var(--portal-border)' }}>
                            {cert.driveUrl ? (
                              <a
                                href={cert.driveUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={cert.documentTitle ? `${cert.documentTitle.replace(/\s+/g, '_')}.pdf` : 'DigiHust_Credential.pdf'}
                                className="w-full inline-flex items-center justify-center px-4 py-2 text-xs font-medium cursor-pointer"
                                style={{
                                  borderRadius: 'var(--portal-radius-sm)',
                                  backgroundColor: 'var(--portal-accent)',
                                  color: 'var(--portal-accent-contrast)',
                                }}
                              >
                                Download PDF
                              </a>
                            ) : (
                              <Link
                                to="/portal/certificates"
                                className="w-full inline-flex items-center justify-center px-4 py-2 text-xs font-medium"
                                style={{
                                  borderRadius: 'var(--portal-radius-sm)',
                                  backgroundColor: 'var(--portal-accent)',
                                  color: 'var(--portal-accent-contrast)',
                                }}
                              >
                                View in Vault
                              </Link>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {myLockedCerts.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <h4 className="text-xs font-medium" style={{ color: 'var(--portal-text-muted)' }}>
                          Documents Under Management Review
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {myLockedCerts.map((cert) => (
                            <div
                              key={cert.id}
                              className="p-4 border space-y-2 dh-portal-card-hover"
                              style={{
                                backgroundColor: 'var(--portal-surface)',
                                borderColor: 'var(--portal-border)',
                                borderRadius: 'var(--portal-radius-md)',
                              }}
                            >
                              <div className="flex items-center justify-between">
                                <StatusText label="Locked" tone="locked" />
                                <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                                  Pending Sign-Off
                                </span>
                              </div>
                              <h5 className="font-semibold text-sm" style={{ color: 'var(--portal-text)' }}>
                                {cert.documentTitle || 'Credential Document'}
                              </h5>
                              <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                                This document will unlock automatically once Executive Management completes final sign-off.
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Panel 4: Squad & Leadership Channel */}
            {staffTab === 'my_squad' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div
                  className="p-6 border space-y-4"
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: 'var(--portal-border)',
                    borderRadius: 'var(--portal-radius-md)',
                  }}
                >
                  <div>
                    <h4 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                      {mySquad ? mySquad.name : 'General Squad'}
                    </h4>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                      Your Assigned Operational Domain
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-secondary)' }}>
                    {mySquad?.description || 'Collaborate with fellow domain specialists on client deliveries, code architecture, and QA verification.'}
                  </p>

                  <div
                    className="p-4 border space-y-2 text-xs"
                    style={{
                      backgroundColor: 'var(--portal-bg)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-sm)',
                    }}
                  >
                    <div className="font-medium" style={{ color: 'var(--portal-text)' }}>Domain Deliverables:</div>
                    <div className="flex flex-wrap gap-1.5">
                      {(mySquad?.specialties || ['Execution', 'Client Deliverables', 'Sprint QA']).map((s) => (
                        <Tag key={s}>{s}</Tag>
                      ))}
                    </div>
                  </div>
                </div>

                <div
                  className="p-6 border space-y-4"
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: 'var(--portal-border)',
                    borderRadius: 'var(--portal-radius-md)',
                  }}
                >
                  <h4 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                    Squad Leadership & Support
                  </h4>

                  {myLeader ? (
                    <div
                      className="p-4 border flex items-center space-x-3"
                      style={{
                        backgroundColor: 'var(--portal-bg)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: 'var(--portal-radius-sm)',
                      }}
                    >
                      <img
                        src={myLeader.avatarUrl}
                        alt={myLeader.name}
                        className="w-10 h-10 rounded-full object-cover border"
                        style={{ borderColor: 'var(--portal-border)' }}
                      />
                      <div>
                        <div className="font-medium text-sm" style={{ color: 'var(--portal-text)' }}>{myLeader.name}</div>
                        <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>{myLeader.title || 'Squad Group Leader'}</div>
                      </div>
                    </div>
                  ) : (
                    <div
                      className="p-4 border text-xs"
                      style={{
                        backgroundColor: 'var(--portal-bg)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: 'var(--portal-radius-sm)',
                        color: 'var(--portal-text-muted)',
                      }}
                    >
                      Your squad is currently managed directly by Executive Management.
                    </div>
                  )}

                  <div
                    className="p-4 border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--portal-bg)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-sm)',
                    }}
                  >
                    <div className="text-xs font-medium" style={{ color: 'var(--portal-text)' }}>Need Help or Have Questions?</div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                      Reach out directly to your squad leader or message executive management for task reassignments or technical blockers.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Panel 5: Announcements & Directives */}
            {staffTab === 'broadcasts' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                    Company Notices & Squad Broadcasts
                  </h3>
                  <Link to="/portal/announcements" className="text-xs font-medium hover:underline" style={{ color: 'var(--portal-accent)' }}>
                    View All Broadcasts
                  </Link>
                </div>

                <div className="space-y-3">
                  {announcements.length === 0 ? (
                    <EmptyState title="No active announcements posted." />
                  ) : (
                    announcements.map((ann) => (
                      <div
                        key={ann.id}
                        className="p-4 border space-y-1.5 dh-portal-card-hover"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: 'var(--portal-radius-md)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <Tag>{ann.scope === 'group' ? 'Squad' : 'Global'}</Tag>
                          <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                            {ann.postedAt ? new Date(ann.postedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent'}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm" style={{ color: 'var(--portal-text)' }}>{ann.title}</h4>
                        <AnnouncementBody text={ann.content || ann.body || ''} className="!text-xs" />
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* User Profile Detail Drawer (Management Only) */}
      {isManagement && selectedUser && (
        <UserProfileDrawer
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
        />
      )}

      {/* Quick Invite Talent Modal (Management Only) */}
      {isManagement && isInviteOpen && (
        <QuickInviteModal
          isOpen={isInviteOpen}
          onClose={() => setIsInviteOpen(false)}
        />
      )}

    </div>
  );
};
