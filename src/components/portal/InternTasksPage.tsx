import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Download, ExternalLink, Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import type { InternTask, User } from '../../types';
import {
  INTERN_STEP_SCORE_MAX,
  INTERN_STEP_SCORE_MIN,
  INTERN_TASK_LINK_URL_MAX,
  INTERN_TASK_REMARKS_MAX,
  buildInternTasksCsv,
  computeOverallPercent,
  computeTaskPercent,
  getLinkHostDisplay,
  getTaskScoredCounts,
  getTodayLocalIsoDate,
  isInternUser,
  isTaskComplete,
  sanitizeStepScoreInput,
  validateInternTaskSubmissionUrl,
} from '../../lib/internTasks';
import { InternTaskFormModal } from './InternTaskFormModal';
import { EmptyState, PageHeader, PortalModal, PortalProgressBar } from './ui';

type StatusFilter = 'all' | 'in_progress' | 'scored';

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return '';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isDueOverdue(dueDate?: string | null, complete?: boolean): boolean {
  if (!dueDate || complete) return false;
  return dueDate < getTodayLocalIsoDate();
}

export const InternTasksPage: React.FC = () => {
  const {
    currentUser,
    currentTier,
    users,
    groups,
    internTasks,
    internTasksAvailable,
    internTaskLinksAvailable,
    internTasksLoading,
    loadInternTasks,
    createInternTaskAction,
    updateInternTaskAction,
    submitInternTaskLinkAction,
    setInternTaskStepScoreAction,
    setInternTaskRemarksAction,
    deleteInternTaskAction,
    showToast,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const initialInternParam = searchParams.get('intern') || 'all';
  const initialTaskParam = searchParams.get('task') || '';

  const isAdmin = currentTier === 'ceo' || currentTier === 'manager';
  const isLeader = currentTier === 'group_leader';
  const canManage = isAdmin || isLeader;
  const isIntern = !canManage && isInternUser(currentUser);

  const [internFilter, setInternFilter] = useState<string>(initialInternParam);
  const [squadFilter, setSquadFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTaskParam);
  const [mobileModalTaskId, setMobileModalTaskId] = useState<string>('');

  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    task: InternTask | null;
  }>({ open: false, mode: 'create', task: null });
  const [deleteConfirmTask, setDeleteConfirmTask] = useState<InternTask | null>(null);

  // Local step score draft / status state keyed by step.id
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [savingSteps, setSavingSteps] = useState<Set<string>>(() => new Set());
  const [savedSteps, setSavedSteps] = useState<Set<string>>(() => new Set());
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [stepHints, setStepHints] = useState<Record<string, string>>({});
  const hintTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    return () => {
      Object.values(hintTimersRef.current).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const showStepHint = (stepId: string, message: string) => {
    setStepHints((prev) => ({ ...prev, [stepId]: message }));
    if (hintTimersRef.current[stepId]) {
      window.clearTimeout(hintTimersRef.current[stepId]);
    }
    hintTimersRef.current[stepId] = window.setTimeout(() => {
      setStepHints((prev) => {
        const next = { ...prev };
        delete next[stepId];
        return next;
      });
    }, 3000);
  };

  // Local remarks state synced to selected task
  const [remarksDraft, setRemarksDraft] = useState('');
  const [isSavingRemarks, setIsSavingRemarks] = useState(false);
  const [remarksError, setRemarksError] = useState<string | null>(null);
  const [remarksSavedNotice, setRemarksSavedNotice] = useState(false);

  // Local intern submission link draft state
  const [linkDrafts, setLinkDrafts] = useState<Record<string, string>>({});
  const [replacingLinkIds, setReplacingLinkIds] = useState<Set<string>>(() => new Set());
  const [submittingLinkIds, setSubmittingLinkIds] = useState<Set<string>>(() => new Set());
  const [linkErrors, setLinkErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    void loadInternTasks({ minIntervalMs: 60_000 });
  }, [loadInternTasks]);

  useEffect(() => {
    const paramIntern = searchParams.get('intern');
    if (paramIntern && canManage) {
      setInternFilter(paramIntern);
    }
    const paramTask = searchParams.get('task');
    if (paramTask) {
      setSelectedTaskId(paramTask);
      if (typeof window !== 'undefined' && window.innerWidth < 1024) {
        setMobileModalTaskId(paramTask);
      }
    }
  }, [searchParams, canManage]);

  const usersById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users || []) {
      if (u?.id) map.set(u.id, u);
    }
    return map;
  }, [users]);

  const modalInternOptions = useMemo(() => {
    return (users || [])
      .filter((u) => {
        if (!isInternUser(u)) return false;
        if (isLeader && currentUser?.groupId) {
          return u.groupId === currentUser.groupId;
        }
        return true;
      })
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [users, isLeader, currentUser?.groupId]);

  const scopedInternOptions = useMemo(() => {
    return modalInternOptions.filter((u) => {
      if (isAdmin && squadFilter !== 'all') {
        return u.groupId === squadFilter;
      }
      return true;
    });
  }, [modalInternOptions, isAdmin, squadFilter]);

  const visibleTasks = useMemo(() => {
    if (!currentUser) return [];
    if (isAdmin) return internTasks;
    if (isLeader) {
      return internTasks.filter((t) => t.groupId === currentUser.groupId);
    }
    if (isIntern) {
      return internTasks.filter((t) => t.internUserId === currentUser.id);
    }
    return [];
  }, [currentUser, isAdmin, isLeader, isIntern, internTasks]);

  const filteredTasks = useMemo(() => {
    return visibleTasks.filter((task) => {
      if (canManage) {
        if (isAdmin && squadFilter !== 'all' && task.groupId !== squadFilter) {
          return false;
        }
        if (internFilter !== 'all' && task.internUserId !== internFilter) {
          return false;
        }
      }
      if (statusFilter === 'scored' && !isTaskComplete(task)) return false;
      if (statusFilter === 'in_progress' && isTaskComplete(task)) return false;
      return true;
    });
  }, [visibleTasks, canManage, isAdmin, squadFilter, internFilter, statusFilter]);

  const activeTask = useMemo(() => {
    if (filteredTasks.length === 0) return null;
    return filteredTasks.find((t) => t.id === selectedTaskId) || filteredTasks[0];
  }, [filteredTasks, selectedTaskId]);

  const mobileModalTask = useMemo(() => {
    if (!mobileModalTaskId) return null;
    return filteredTasks.find((t) => t.id === mobileModalTaskId) || null;
  }, [filteredTasks, mobileModalTaskId]);

  const detailTaskForSync = mobileModalTask || activeTask;

  // Keep draft scores & remarks aligned with the currently visible task
  useEffect(() => {
    if (!detailTaskForSync) return;
    const nextScores: Record<string, string> = {};
    for (const s of detailTaskForSync.steps) {
      nextScores[s.id] = s.score !== null && s.score !== undefined ? String(s.score) : '';
    }
    setDraftScores(nextScores);
    setStepErrors({});
    setRemarksDraft(detailTaskForSync.remarks || '');
    setRemarksError(null);
    setRemarksSavedNotice(false);
    const nextLinks: Record<string, string> = {};
    for (const l of detailTaskForSync.links || []) {
      nextLinks[l.id] = l.url || '';
    }
    setLinkDrafts(nextLinks);
    setReplacingLinkIds(new Set());
    setLinkErrors({});
  }, [detailTaskForSync?.id, detailTaskForSync?.remarks]);

  if (!currentUser) return null;

  // Overall line computation
  const selectedInternTasks =
    canManage && internFilter !== 'all'
      ? visibleTasks.filter((t) => t.internUserId === internFilter)
      : isIntern
        ? visibleTasks
        : [];
  const overallPercent = computeOverallPercent(selectedInternTasks);

  const handleScoreSave = async (taskId: string, stepId: string, prevScore: number | null, nextScore: number | null) => {
    if (!canManage) return;
    setDraftScores((prev) => ({
      ...prev,
      [stepId]: nextScore === null ? '' : String(nextScore),
    }));
    setStepErrors((prev) => {
      const next = { ...prev };
      delete next[stepId];
      return next;
    });
    setSavingSteps((prev) => new Set(prev).add(stepId));

    const res = await setInternTaskStepScoreAction(taskId, stepId, nextScore);

    setSavingSteps((prev) => {
      const next = new Set(prev);
      next.delete(stepId);
      return next;
    });

    if (!res.success) {
      // Rollback draft to persisted value on failure
      setDraftScores((prev) => ({
        ...prev,
        [stepId]: prevScore === null ? '' : String(prevScore),
      }));
      setStepErrors((prev) => ({
        ...prev,
        [stepId]: res.error || 'Could not save score.',
      }));
      return;
    }

    setSavedSteps((prev) => new Set(prev).add(stepId));
    window.setTimeout(() => {
      setSavedSteps((prev) => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }, 1500);
  };

  const handleSaveRemarks = async (taskId: string) => {
    if (!canManage || isSavingRemarks) return;
    if (remarksDraft.length > INTERN_TASK_REMARKS_MAX) {
      setRemarksError(`Remarks must be ${INTERN_TASK_REMARKS_MAX} characters or fewer.`);
      return;
    }
    setIsSavingRemarks(true);
    setRemarksError(null);
    const res = await setInternTaskRemarksAction(taskId, remarksDraft);
    setIsSavingRemarks(false);
    if (!res.success) {
      setRemarksError(res.error || 'Could not save remarks.');
      return;
    }
    setRemarksSavedNotice(true);
    window.setTimeout(() => setRemarksSavedNotice(false), 1800);
  };

  const handleLinkSubmit = async (taskId: string, linkId: string) => {
    if (!isIntern || submittingLinkIds.has(linkId)) return;
    const rawUrl = linkDrafts[linkId] || '';
    const check = validateInternTaskSubmissionUrl(rawUrl);
    if (!check.ok) {
      setLinkErrors((prev) => ({ ...prev, [linkId]: check.error }));
      return;
    }

    setLinkErrors((prev) => {
      const next = { ...prev };
      delete next[linkId];
      return next;
    });
    setSubmittingLinkIds((prev) => new Set(prev).add(linkId));

    const res = await submitInternTaskLinkAction(taskId, linkId, check.value);

    setSubmittingLinkIds((prev) => {
      const next = new Set(prev);
      next.delete(linkId);
      return next;
    });

    if (!res.success) {
      // Keep typed URL so the intern can fix and retry
      setLinkErrors((prev) => ({ ...prev, [linkId]: res.error || 'Could not submit link.' }));
      return;
    }

    setReplacingLinkIds((prev) => {
      const next = new Set(prev);
      next.delete(linkId);
      return next;
    });
    setLinkDrafts((prev) => ({ ...prev, [linkId]: check.value }));
  };

  const handleExportCsv = () => {
    if (!canManage || filteredTasks.length === 0) return;
    const csv = buildInternTasksCsv(filteredTasks, usersById, groups);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `intern-tasks-${getTodayLocalIsoDate()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderDetailContent = (task: InternTask) => {
    const internUser = usersById.get(task.internUserId);
    const pct = computeTaskPercent(task.steps);
    const { scoredCount, totalCount } = getTaskScoredCounts(task.steps);
    const complete = isTaskComplete(task);
    const overdue = isDueOverdue(task.dueDate, complete);

    return (
      <div
        className="p-5 border space-y-5"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
          borderRadius: '12px',
        }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <h2 className="text-lg font-semibold break-words" style={{ color: 'var(--portal-text)' }}>
              {task.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
              <span>Intern: {internUser?.name || task.internUserId}</span>
              {task.dueDate && (
                <span style={{ color: overdue ? 'var(--portal-overdue-text)' : 'var(--portal-text-muted)' }}>
                  Due {formatShortDate(task.dueDate)}
                </span>
              )}
            </div>
          </div>

          {canManage && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setFormModalState({ open: true, mode: 'edit', task })}
                className="inline-flex items-center gap-1.5 px-3 h-8 border rounded-[8px] text-xs font-medium cursor-pointer hover:bg-[var(--portal-surface-subtle)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteConfirmTask(task)}
                className="inline-flex items-center gap-1.5 px-3 h-8 border rounded-[8px] text-xs font-medium cursor-pointer hover:bg-[var(--portal-surface-subtle)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-status-danger)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Total Summary */}
        <div
          className="p-4 border space-y-2"
          style={{
            backgroundColor: 'var(--portal-bg)',
            borderColor: 'var(--portal-border)',
            borderRadius: '8px',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-semibold tabular-nums" style={{ color: 'var(--portal-text)' }}>
              {pct !== null ? `Total: ${pct}%` : 'Not scored'}
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
              {scoredCount} of {totalCount} {totalCount === 1 ? 'step' : 'steps'} scored
            </span>
          </div>
          <PortalProgressBar
            variant="compact"
            value={pct ?? 0}
            max={100}
            showCompactPercent={false}
            label={`${task.title} score percentage`}
          />
        </div>

        {task.description && (
          <p
            className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap"
            style={{ color: 'var(--portal-text-secondary)' }}
          >
            {task.description}
          </p>
        )}

        {/* Links */}
        {internTaskLinksAvailable && (task.links?.length || 0) > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--portal-text-muted)' }}>
              Links
            </h3>
            <div className="space-y-2">
              {(task.links || []).map((link) => {
                const urlCheck = link.url ? validateInternTaskSubmissionUrl(link.url) : { ok: false as const };
                const safeHref = urlCheck.ok ? urlCheck.value : null;
                const isReplacing = replacingLinkIds.has(link.id);
                const isSubmittingLink = submittingLinkIds.has(link.id);
                const draftUrl = linkDrafts[link.id] !== undefined ? linkDrafts[link.id] : link.url || '';
                const linkErr = linkErrors[link.id];

                return (
                  <div
                    key={link.id}
                    className="p-3 border space-y-1.5"
                    style={{
                      backgroundColor: 'var(--portal-bg)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: '8px',
                    }}
                  >
                    {canManage ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium" style={{ color: 'var(--portal-text)' }}>
                          {link.label}
                        </span>
                        {safeHref ? (
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium hover:underline truncate max-w-[240px]"
                              style={{ color: 'var(--portal-accent)' }}
                              title={safeHref}
                            >
                              <span className="truncate">{getLinkHostDisplay(safeHref)}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </a>
                            {link.submittedAt && (
                              <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                                {formatShortDate(link.submittedAt)}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--portal-text-muted)' }}>
                            Not submitted yet
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-medium" style={{ color: 'var(--portal-text)' }}>
                            {link.label}
                          </span>
                          {safeHref && !isReplacing && (
                            <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                              <a
                                href={safeHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium hover:underline truncate max-w-[220px]"
                                style={{ color: 'var(--portal-accent)' }}
                                title={safeHref}
                              >
                                <span className="truncate">{getLinkHostDisplay(safeHref)}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                              {link.submittedAt && (
                                <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                                  {formatShortDate(link.submittedAt)}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setLinkDrafts((prev) => ({ ...prev, [link.id]: link.url || '' }));
                                  setReplacingLinkIds((prev) => new Set(prev).add(link.id));
                                }}
                                className="text-xs font-medium hover:underline cursor-pointer"
                                style={{ color: 'var(--portal-text-secondary)' }}
                              >
                                Replace
                              </button>
                            </div>
                          )}
                        </div>

                        {(!safeHref || isReplacing) && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="url"
                              maxLength={INTERN_TASK_LINK_URL_MAX}
                              value={draftUrl}
                              onChange={(e) => {
                                setLinkDrafts((prev) => ({ ...prev, [link.id]: e.target.value }));
                                if (linkErr) {
                                  setLinkErrors((prev) => {
                                    const next = { ...prev };
                                    delete next[link.id];
                                    return next;
                                  });
                                }
                              }}
                              placeholder="https://..."
                              aria-label={`${link.label} URL`}
                              className="flex-1 min-w-0 h-9 px-3 text-xs border rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                              style={{
                                backgroundColor: 'var(--portal-input-bg)',
                                borderColor: linkErr ? 'var(--portal-status-danger)' : 'var(--portal-border)',
                                color: 'var(--portal-text)',
                              }}
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isSubmittingLink}
                                onClick={() => void handleLinkSubmit(task.id, link.id)}
                                className="px-3.5 h-9 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50"
                                style={{
                                  backgroundColor: 'var(--portal-accent)',
                                  color: 'var(--portal-accent-contrast)',
                                }}
                              >
                                {isSubmittingLink ? 'Saving...' : 'Submit'}
                              </button>
                              {isReplacing && (
                                <button
                                  type="button"
                                  disabled={isSubmittingLink}
                                  onClick={() => {
                                    setReplacingLinkIds((prev) => {
                                      const next = new Set(prev);
                                      next.delete(link.id);
                                      return next;
                                    });
                                    setLinkErrors((prev) => {
                                      const next = { ...prev };
                                      delete next[link.id];
                                      return next;
                                    });
                                  }}
                                  className="px-2.5 h-9 border rounded-[8px] text-xs font-medium cursor-pointer"
                                  style={{
                                    borderColor: 'var(--portal-border)',
                                    color: 'var(--portal-text-muted)',
                                  }}
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </div>
                        )}

                        {linkErr && (
                          <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
                            {linkErr}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Steps & Scores */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--portal-text-muted)' }}>
            Steps
          </h3>
          <div className="space-y-2">
            {task.steps.map((step, idx) => {
              const draftStr =
                draftScores[step.id] !== undefined
                  ? draftScores[step.id]
                  : step.score !== null
                    ? String(step.score)
                    : '';
              const isSavingStep = savingSteps.has(step.id);
              const isSavedStep = savedSteps.has(step.id);
              const stepError = stepErrors[step.id];
              const numericVal = draftStr === '' ? null : Number(draftStr);

              return (
                <div
                  key={step.id}
                  className="p-3.5 border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--portal-bg)',
                    borderColor: 'var(--portal-border)',
                    borderRadius: '8px',
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="text-xs font-mono shrink-0 pt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                        {idx + 1}.
                      </span>
                      <span className="text-sm font-medium break-words" style={{ color: 'var(--portal-text)' }}>
                        {step.title}
                      </span>
                    </div>

                    {canManage ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isSavingStep || numericVal === null || numericVal <= INTERN_STEP_SCORE_MIN}
                          onClick={() => {
                            if (numericVal === null) return;
                            const next = Math.max(INTERN_STEP_SCORE_MIN, numericVal - 1);
                            void handleScoreSave(task.id, step.id, step.score, next);
                          }}
                          aria-label={`Decrease score for ${step.title}`}
                          className="w-7 h-8 border rounded-[6px] flex items-center justify-center cursor-pointer disabled:opacity-40"
                          style={{
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text)',
                          }}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <input
                          type="number"
                          min={INTERN_STEP_SCORE_MIN}
                          max={INTERN_STEP_SCORE_MAX}
                          step={1}
                          inputMode="numeric"
                          value={draftStr}
                          placeholder="Not scored"
                          aria-label={`Score for ${step.title}`}
                          onChange={(e) => {
                            const sanitized = sanitizeStepScoreInput(e.target.value);
                            if (sanitized.kind === 'empty') {
                              setDraftScores((prev) => ({ ...prev, [step.id]: '' }));
                              if (step.score !== null) {
                                void handleScoreSave(task.id, step.id, step.score, null);
                              }
                              return;
                            }
                            if (sanitized.kind === 'invalid') {
                              showStepHint(step.id, sanitized.message);
                              return;
                            }
                            setDraftScores((prev) => ({ ...prev, [step.id]: sanitized.text }));
                            if (sanitized.value !== step.score) {
                              void handleScoreSave(task.id, step.id, step.score, sanitized.value);
                            }
                          }}
                          className="w-24 h-8 px-2 text-xs text-center tabular-nums border rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            backgroundColor: 'var(--portal-input-bg)',
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text)',
                          }}
                        />

                        <button
                          type="button"
                          disabled={isSavingStep || (numericVal !== null && numericVal >= INTERN_STEP_SCORE_MAX)}
                          onClick={() => {
                            const next = numericVal === null ? 0 : Math.min(INTERN_STEP_SCORE_MAX, numericVal + 1);
                            void handleScoreSave(task.id, step.id, step.score, next);
                          }}
                          aria-label={`Increase score for ${step.title}`}
                          className="w-7 h-8 border rounded-[6px] flex items-center justify-center cursor-pointer disabled:opacity-40"
                          style={{
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text)',
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>

                        {step.score !== null && (
                          <button
                            type="button"
                            disabled={isSavingStep}
                            onClick={() => void handleScoreSave(task.id, step.id, step.score, null)}
                            className="px-2 h-8 text-xs font-medium hover:underline cursor-pointer disabled:opacity-40"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    ) : (
                      <span
                        className="text-xs font-semibold tabular-nums shrink-0"
                        style={{ color: step.score !== null ? 'var(--portal-text)' : 'var(--portal-text-muted)' }}
                      >
                        {step.score !== null ? `${step.score} / 10` : 'Not scored'}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span style={{ color: 'var(--portal-text-muted)' }}>
                      {step.scoredByName && step.scoredAt
                        ? `Scored by ${step.scoredByName}, ${formatShortDate(step.scoredAt)}`
                        : step.score === null
                          ? 'Not scored'
                          : ''}
                    </span>
                    {isSavingStep && (
                      <span style={{ color: 'var(--portal-text-muted)' }}>Saving...</span>
                    )}
                    {!isSavingStep && isSavedStep && (
                      <span style={{ color: 'var(--p-status-active)' }}>Saved</span>
                    )}
                  </div>

                  {stepHints[step.id] && (
                    <p className="text-xs" style={{ color: 'var(--p-warning)' }}>
                      {stepHints[step.id]}
                    </p>
                  )}

                  {stepError && (
                    <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
                      {stepError}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Remarks */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--portal-text-muted)' }}>
              Remarks
            </h3>
            {canManage && (
              <span
                className="text-xs tabular-nums"
                style={{
                  color:
                    remarksDraft.length > INTERN_TASK_REMARKS_MAX
                      ? 'var(--portal-status-danger)'
                      : 'var(--portal-text-muted)',
                }}
              >
                {remarksDraft.length} / {INTERN_TASK_REMARKS_MAX}
              </span>
            )}
          </div>

          {canManage ? (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={remarksDraft}
                onChange={(e) => {
                  setRemarksDraft(e.target.value);
                  if (remarksError) setRemarksError(null);
                }}
                placeholder="Write remarks for this intern..."
                className="w-full p-3 text-xs border rounded-[8px] resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: remarksError ? 'var(--portal-status-danger)' : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              {remarksError && (
                <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
                  {remarksError}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                  {task.remarksUpdatedBy && task.remarksUpdatedAt
                    ? `Updated by ${task.remarksUpdatedBy}, ${formatShortDate(task.remarksUpdatedAt)}`
                    : ''}
                </span>
                <div className="flex items-center gap-2">
                  {remarksSavedNotice && (
                    <span className="text-xs" style={{ color: 'var(--p-status-active)' }}>
                      Saved
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={
                      isSavingRemarks ||
                      remarksDraft.length > INTERN_TASK_REMARKS_MAX ||
                      remarksDraft === (task.remarks || '')
                    }
                    onClick={() => void handleSaveRemarks(task.id)}
                    className="px-3.5 h-8 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--portal-accent)',
                      color: 'var(--portal-accent-contrast)',
                    }}
                  >
                    {isSavingRemarks ? 'Saving...' : 'Save remarks'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div
              className="p-3.5 border text-xs space-y-1"
              style={{
                backgroundColor: 'var(--portal-bg)',
                borderColor: 'var(--portal-border)',
                borderRadius: '8px',
              }}
            >
              <p className="leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--portal-text-secondary)' }}>
                {task.remarks || 'No remarks yet.'}
              </p>
              {task.remarksUpdatedBy && task.remarksUpdatedAt && (
                <p className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                  Updated by {task.remarksUpdatedBy}, {formatShortDate(task.remarksUpdatedAt)}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Intern tasks"
        primaryAction={
          canManage ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredTasks.length === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 border rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50 hover:bg-[var(--portal-surface-subtle)]"
                style={{
                  borderColor: 'var(--portal-border)',
                  backgroundColor: 'var(--portal-surface)',
                  color: 'var(--portal-text)',
                }}
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setFormModalState({ open: true, mode: 'create', task: null })}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-[8px] text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--portal-accent)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>New task</span>
              </button>
            </div>
          ) : undefined
        }
      />

      {!internTasksAvailable && (
        <div
          className="p-4 border text-xs"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
            color: 'var(--portal-text-muted)',
          }}
        >
          Intern tasks are not turned on in this environment yet.
        </div>
      )}

      {/* Leader / Admin Filter Row (single non-wrapping row, no counts in pills) */}
      {canManage && (
        <div
          className="p-3.5 border flex items-center gap-2.5 overflow-x-auto scrollbar-none"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <select
            value={internFilter}
            onChange={(e) => {
              const next = e.target.value;
              setInternFilter(next);
              const nextParams = new URLSearchParams(searchParams);
              if (next === 'all') nextParams.delete('intern');
              else nextParams.set('intern', next);
              setSearchParams(nextParams, { replace: true });
            }}
            aria-label="Filter by intern"
            className="h-9 px-3 border rounded-[8px] text-xs font-medium shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            <option value="all">All interns</option>
            {scopedInternOptions.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              value={squadFilter}
              onChange={(e) => {
                setSquadFilter(e.target.value);
                setInternFilter('all');
              }}
              aria-label="Filter by squad"
              className="h-9 px-3 border rounded-[8px] text-xs font-medium shrink-0 cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            >
              <option value="all">All squads</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}

          <div
            className="flex flex-nowrap items-center gap-1.5 ml-auto shrink-0"
            role="group"
            aria-label="Filter by status"
          >
            {[
              { id: 'all' as StatusFilter, label: 'All' },
              { id: 'in_progress' as StatusFilter, label: 'In progress' },
              { id: 'scored' as StatusFilter, label: 'Scored' },
            ].map((pill) => {
              const active = statusFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(pill.id)}
                  className="px-3.5 h-9 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--portal-accent)' : 'var(--p-surface-subtle)',
                    borderColor: active ? 'var(--portal-accent)' : 'var(--portal-border)',
                    color: active ? 'var(--portal-accent-contrast)' : 'var(--portal-text-secondary)',
                  }}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Overall Percentage Summary Line */}
      {overallPercent !== null && (
        <p className="text-sm font-medium tabular-nums" style={{ color: 'var(--portal-text)' }}>
          {canManage && internFilter !== 'all'
            ? `Overall: ${overallPercent}% across ${selectedInternTasks.length} ${selectedInternTasks.length === 1 ? 'task' : 'tasks'}`
            : `Overall: ${overallPercent}%`}
        </p>
      )}

      {/* Task List & Detail Layout */}
      {internTasksLoading && internTasks.length === 0 ? (
        <div
          className="p-8 border text-center text-xs"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
            color: 'var(--portal-text-muted)',
          }}
        >
          Loading intern tasks...
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          title="No tasks yet."
          description={
            canManage
              ? 'Create a task for an intern to track steps and scores.'
              : 'Tasks assigned to you will appear here.'
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(300px,380px)_1fr] gap-6 items-start">
          {/* Left Selector Cards (no divider lines between rows) */}
          <div className="space-y-2.5">
            {filteredTasks.map((task) => {
              const internUser = usersById.get(task.internUserId);
              const internName = internUser?.name || task.internUserId;
              const pct = computeTaskPercent(task.steps);
              const { scoredCount, totalCount } = getTaskScoredCounts(task.steps);
              const complete = isTaskComplete(task);
              const overdue = isDueOverdue(task.dueDate, complete);
              const selected = activeTask?.id === task.id;

              return (
                <button
                  key={task.id}
                  type="button"
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => {
                    setSelectedTaskId(task.id);
                    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                      setMobileModalTaskId(task.id);
                    }
                  }}
                  className={`w-full text-left p-4 border rounded-[12px] space-y-2.5 cursor-pointer dh-portal-card-hover ${
                    selected ? 'dh-portal-card-hover--selected' : ''
                  }`}
                  style={{
                    backgroundColor: selected
                      ? 'var(--portal-card-selected, var(--portal-accent-soft))'
                      : 'var(--portal-surface)',
                    borderColor: selected ? 'var(--portal-accent)' : 'var(--portal-border)',
                    boxShadow: 'var(--portal-shadow-sm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {internUser?.avatarUrl ? (
                        <img
                          src={internUser.avatarUrl}
                          alt={internName}
                          className="w-6 h-6 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <span
                          className="w-6 h-6 rounded-full inline-flex items-center justify-center text-[10px] font-semibold shrink-0"
                          style={{
                            backgroundColor: 'var(--p-surface-subtle)',
                            color: 'var(--portal-text-secondary)',
                          }}
                        >
                          {getInitials(internName)}
                        </span>
                      )}
                      <span className="text-xs truncate" style={{ color: 'var(--portal-text-secondary)' }}>
                        {internName}
                      </span>
                    </div>

                    {task.dueDate && (
                      <span
                        className="text-[11px] tabular-nums shrink-0"
                        style={{ color: overdue ? 'var(--portal-overdue-text)' : 'var(--portal-text-muted)' }}
                      >
                        Due {formatShortDate(task.dueDate)}
                      </span>
                    )}
                  </div>

                  <div className="font-semibold text-sm break-words" style={{ color: 'var(--portal-text)' }}>
                    {task.title}
                  </div>

                  <div className="space-y-1.5">
                    <PortalProgressBar
                      variant="compact"
                      value={pct ?? 0}
                      max={100}
                      showCompactPercent={pct !== null}
                      label={`${task.title} score progress`}
                    />
                    <div
                      className="text-xs tabular-nums"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      {pct !== null
                        ? `${scoredCount} of ${totalCount} ${totalCount === 1 ? 'step' : 'steps'} scored`
                        : `${scoredCount} of ${totalCount} steps · Not scored`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detail Panel (Desktop) */}
          <div className="hidden lg:block min-w-0">
            {activeTask && renderDetailContent(activeTask)}
          </div>
        </div>
      )}

      {/* Mobile Detail Modal */}
      <PortalModal
        open={Boolean(mobileModalTask)}
        onClose={() => setMobileModalTaskId('')}
        labelledBy="mobile-intern-task-detail"
        maxWidthClassName="max-w-lg"
        panelClassName="p-0 max-h-[90vh] overflow-y-auto"
      >
        {mobileModalTask && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMobileModalTaskId('')}
              aria-label="Close task details"
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
            {renderDetailContent(mobileModalTask)}
          </div>
        )}
      </PortalModal>

      {/* Create / Edit Task Modal */}
      <InternTaskFormModal
        open={formModalState.open}
        mode={formModalState.mode}
        initialTask={formModalState.task}
        internOptions={modalInternOptions}
        isAdmin={isAdmin}
        groups={groups}
        linksAvailable={internTaskLinksAvailable}
        defaultInternId={internFilter !== 'all' ? internFilter : ''}
        onClose={() => setFormModalState({ open: false, mode: 'create', task: null })}
        onCreate={createInternTaskAction}
        onUpdate={updateInternTaskAction}
        onBatchSuccessToast={(msg) => showToast(msg, 'success')}
      />

      {/* Delete Task Confirmation Modal */}
      <PortalModal
        open={Boolean(deleteConfirmTask)}
        onClose={() => setDeleteConfirmTask(null)}
        labelledBy="intern-task-delete-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 space-y-4"
      >
        {deleteConfirmTask && (
          <>
            <h3
              id="intern-task-delete-title"
              className="text-base font-semibold"
              style={{ color: 'var(--portal-text)' }}
            >
              Delete task?
            </h3>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-secondary)' }}>
              Delete &ldquo;{deleteConfirmTask.title}&rdquo; and all of its steps and scores? This cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmTask(null)}
                className="px-4 h-9 border rounded-[8px] text-xs font-medium cursor-pointer"
                style={{
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text-secondary)',
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const idToDelete = deleteConfirmTask.id;
                  setDeleteConfirmTask(null);
                  setMobileModalTaskId('');
                  await deleteInternTaskAction(idToDelete);
                }}
                className="px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--portal-status-danger)',
                  color: 'var(--portal-accent-contrast)',
                }}
              >
                Delete
              </button>
            </div>
          </>
        )}
      </PortalModal>
    </div>
  );
};
