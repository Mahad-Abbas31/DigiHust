import React, { useState, useEffect, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import type { Group, InternTask, SubTask, User } from '../../types';
import {
  INTERN_TASK_DESCRIPTION_MAX,
  INTERN_TASK_LINKS_MAX,
  INTERN_TASK_LINK_LABEL_MAX,
  INTERN_TASK_MAX_STEPS,
  INTERN_TASK_TITLE_MAX,
  getTodayLocalIsoDate,
  isInternUser,
  validateInternTaskDescription,
  validateInternTaskDueDate,
  validateInternTaskLinks,
  validateInternTaskSteps,
  validateInternTaskTitle,
} from '../../lib/internTasks';
import { ChecklistBuilder } from './ChecklistBuilder';
import { PortalModal } from './ui';

export interface InternTaskFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialTask?: InternTask | null;
  internOptions: User[];
  isAdmin?: boolean;
  groups?: Group[];
  linksAvailable?: boolean;
  defaultInternId?: string;
  onClose: () => void;
  onCreate: (
    input: {
      internUserId: string;
      title: string;
      description: string | null;
      dueDate: string | null;
      steps: ReadonlyArray<{ title: string }>;
      links?: ReadonlyArray<{ label: string }>;
    },
    options?: { silentErrorToast?: boolean }
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdate: (
    taskId: string,
    fields: { title: string; description: string | null; dueDate: string | null },
    nextSteps: ReadonlyArray<{ id?: string; title: string }>,
    nextLinks?: ReadonlyArray<{ id?: string; label: string }>
  ) => Promise<{ success: boolean; error?: string }>;
  onBatchSuccessToast?: (message: string) => void;
}

interface FormErrors {
  intern?: string;
  title?: string;
  description?: string;
  dueDate?: string;
  steps?: string;
  links?: string;
  submit?: string;
}

export const InternTaskFormModal: React.FC<InternTaskFormModalProps> = ({
  open,
  mode,
  initialTask,
  internOptions,
  isAdmin = false,
  groups = [],
  linksAvailable = true,
  defaultInternId = '',
  onClose,
  onCreate,
  onUpdate,
  onBatchSuccessToast,
}) => {
  const [selectedInternIds, setSelectedInternIds] = useState<string[]>([]);
  const [internSearch, setInternSearch] = useState('');
  const [internSquadFilter, setInternSquadFilter] = useState<string>('all');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [steps, setSteps] = useState<SubTask[]>([]);
  const [linkSteps, setLinkSteps] = useState<SubTask[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const todayIso = getTodayLocalIsoDate();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setIsSaving(false);
    setInternSearch('');
    setInternSquadFilter('all');
    if (mode === 'edit' && initialTask) {
      setSelectedInternIds([initialTask.internUserId]);
      setTitle(initialTask.title);
      setDescription(initialTask.description || '');
      setDueDate(initialTask.dueDate || '');
      setSteps(
        initialTask.steps.map((s) => ({
          id: s.id,
          title: s.title,
          assignedMemberId: initialTask.internUserId,
          assignedMemberName: '',
          status: s.score !== null ? 'completed' : 'todo',
        }))
      );
      setLinkSteps(
        (initialTask.links || []).map((l) => ({
          id: l.id,
          title: l.label,
          assignedMemberId: initialTask.internUserId,
          assignedMemberName: '',
          status: l.url ? 'completed' : 'todo',
        }))
      );
      return;
    }

    const defaultSelected =
      defaultInternId && internOptions.some((u) => u.id === defaultInternId)
        ? [defaultInternId]
        : [];
    setSelectedInternIds(defaultSelected);
    setTitle('');
    setDescription('');
    setDueDate('');
    setSteps([]);
    setLinkSteps([]);
  }, [open, mode, initialTask, internOptions, defaultInternId]);

  const internById = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of internOptions) {
      map.set(u.id, u);
    }
    return map;
  }, [internOptions]);

  const filteredPickerInterns = useMemo(() => {
    const q = internSearch.trim().toLowerCase();
    return internOptions.filter((u) => {
      if (isAdmin && internSquadFilter !== 'all' && u.groupId !== internSquadFilter) {
        return false;
      }
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.memberId || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q)
      );
    });
  }, [internOptions, isAdmin, internSquadFilter, internSearch]);

  const toggleInternSelection = (id: string) => {
    setSelectedInternIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    if (errors.intern) setErrors((prev) => ({ ...prev, intern: undefined }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const nextErrors: FormErrors = {};

    const validSelectedIds = selectedInternIds.filter((id) => {
      const candidate = internById.get(id);
      return Boolean(candidate && isInternUser(candidate));
    });

    if (mode === 'create' && validSelectedIds.length === 0) {
      nextErrors.intern = 'Select at least 1 intern.';
    }

    const titleCheck = validateInternTaskTitle(title);
    if (!titleCheck.ok) nextErrors.title = titleCheck.error;

    const descCheck = validateInternTaskDescription(description);
    if (!descCheck.ok) nextErrors.description = descCheck.error;

    const isUnchangedHistoricalDate =
      mode === 'edit' && initialTask && (initialTask.dueDate || '') === dueDate.trim();
    const dueCheck = isUnchangedHistoricalDate
      ? { ok: true as const, value: dueDate.trim() || null }
      : validateInternTaskDueDate(dueDate);
    if (!dueCheck.ok) nextErrors.dueDate = dueCheck.error;

    const stepsCheck = validateInternTaskSteps(steps);
    if (!stepsCheck.ok) nextErrors.steps = stepsCheck.error;

    const linksCheck = validateInternTaskLinks(linkSteps.map((l) => ({ label: l.title })));
    if (!linksCheck.ok) nextErrors.links = linksCheck.error;

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    if (mode === 'edit' && initialTask) {
      const keptIds = new Set(steps.map((s) => s.id));
      const removedScored = initialTask.steps.some(
        (orig) => !keptIds.has(orig.id) && orig.score !== null
      );
      if (
        removedScored &&
        !confirm('You removed one or more steps that already have a score. Delete those scores?')
      ) {
        return;
      }

      setIsSaving(true);
      setErrors({});
      const res = await onUpdate(
        initialTask.id,
        {
          title: titleCheck.ok ? titleCheck.value : title.trim(),
          description: descCheck.ok ? descCheck.value : null,
          dueDate: dueCheck.ok ? dueCheck.value : null,
        },
        steps.map((s) => ({ id: s.id, title: s.title.trim() })),
        linksAvailable ? linkSteps.map((l) => ({ id: l.id, label: l.title.trim() })) : undefined
      );
      setIsSaving(false);
      if (!res.success) {
        setErrors({ submit: res.error || 'Could not save task.' });
        return;
      }
      onClose();
      return;
    }

    setIsSaving(true);
    setErrors({});

    let createdCount = 0;
    const failedIds: string[] = [];
    const failedNames: string[] = [];
    let lastError = '';

    for (const id of validSelectedIds) {
      const res = await onCreate(
        {
          internUserId: id,
          title: titleCheck.ok ? titleCheck.value : title.trim(),
          description: descCheck.ok ? descCheck.value : null,
          dueDate: dueCheck.ok ? dueCheck.value : null,
          steps: steps.map((s) => ({ title: s.title.trim() })),
          links: linksAvailable ? linkSteps.map((l) => ({ label: l.title.trim() })) : undefined,
        },
        { silentErrorToast: true }
      );
      if (res.success) {
        createdCount += 1;
      } else {
        failedIds.push(id);
        failedNames.push(internById.get(id)?.name || id);
        if (res.error) lastError = res.error;
      }
    }

    setIsSaving(false);

    if (failedIds.length > 0) {
      // Keep modal open with ONLY the failed interns selected so retry creates no duplicates
      setSelectedInternIds(failedIds);
      const summary =
        createdCount > 0
          ? `Created for ${createdCount} ${createdCount === 1 ? 'intern' : 'interns'}. Failed for: ${failedNames.join(', ')}. ${lastError}`.trim()
          : `Could not create task for: ${failedNames.join(', ')}. ${lastError}`.trim();
      setErrors({ submit: summary });
      return;
    }

    if (onBatchSuccessToast) {
      onBatchSuccessToast(
        createdCount === 1 ? 'Task created.' : `Task created for ${createdCount} interns.`
      );
    }
    onClose();
  };

  return (
    <PortalModal
      open={open}
      onClose={onClose}
      labelledBy="intern-task-form-title"
      maxWidthClassName="max-w-lg"
      panelClassName="p-6 max-h-[90vh] overflow-y-auto space-y-5"
    >
      <div className="flex items-center justify-between">
        <h2
          id="intern-task-form-title"
          className="text-base font-semibold"
          style={{ color: 'var(--portal-text)' }}
        >
          {mode === 'create' ? 'New intern task' : 'Edit intern task'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-8 h-8 rounded-[8px] flex items-center justify-center cursor-pointer hover:bg-[var(--portal-surface-subtle)]"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'edit' && initialTask ? (
          <div className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
            <span>Intern: </span>
            <strong style={{ color: 'var(--portal-text)' }}>
              {internById.get(initialTask.internUserId)?.name || initialTask.internUserId}
            </strong>
          </div>
        ) : (
          <div className="space-y-2">
            <label
              htmlFor="intern-task-intern-search"
              className="block text-xs font-medium"
              style={{ color: 'var(--portal-text-secondary)' }}
            >
              Interns *
            </label>

            {selectedInternIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedInternIds.map((id) => {
                  const u = internById.get(id);
                  if (!u) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border rounded-full"
                      style={{
                        backgroundColor: 'var(--p-surface-subtle)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      <span>{u.name}</span>
                      <button
                        type="button"
                        onClick={() => toggleInternSelection(id)}
                        aria-label={`Remove ${u.name}`}
                        className="cursor-pointer hover:opacity-75"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--portal-text-muted)' }}
                />
                <input
                  id="intern-task-intern-search"
                  type="text"
                  value={internSearch}
                  onChange={(e) => setInternSearch(e.target.value)}
                  placeholder="Search interns..."
                  className="w-full h-9 pl-8 pr-3 text-xs border rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              {isAdmin && (
                <select
                  value={internSquadFilter}
                  onChange={(e) => setInternSquadFilter(e.target.value)}
                  aria-label="Filter interns by squad"
                  className="h-9 px-3 text-xs border rounded-[8px] cursor-pointer"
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
            </div>

            <div
              className="max-h-40 overflow-y-auto border rounded-[8px] p-1.5 space-y-1"
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: errors.intern ? 'var(--portal-status-danger)' : 'var(--portal-border)',
              }}
            >
              {filteredPickerInterns.length === 0 ? (
                <p className="text-xs px-2 py-2" style={{ color: 'var(--portal-text-muted)' }}>
                  No interns match your search.
                </p>
              ) : (
                filteredPickerInterns.map((u) => {
                  const checked = selectedInternIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-[6px] text-xs cursor-pointer hover:bg-[var(--portal-surface-subtle)]"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleInternSelection(u.id)}
                      />
                      <span className="truncate flex-1">{u.name}</span>
                      {u.memberId && (
                        <span className="text-[11px] shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                          {u.memberId}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            <p className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
              A separate task is created for each intern. Scores are separate.
            </p>
            {errors.intern && (
              <p className="text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                {errors.intern}
              </p>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="intern-task-title"
            className="block text-xs font-medium mb-1"
            style={{ color: 'var(--portal-text-secondary)' }}
          >
            Title *
          </label>
          <input
            id="intern-task-title"
            type="text"
            maxLength={INTERN_TASK_TITLE_MAX}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
            }}
            placeholder="e.g. Build onboarding screen components"
            className="w-full h-10 px-3 text-xs border rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: errors.title ? 'var(--portal-status-danger)' : 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          />
          {errors.title && (
            <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
              {errors.title}
            </p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor="intern-task-description"
              className="block text-xs font-medium"
              style={{ color: 'var(--portal-text-secondary)' }}
            >
              Description (optional)
            </label>
            <span className="text-[11px] tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
              {description.length} / {INTERN_TASK_DESCRIPTION_MAX}
            </span>
          </div>
          <textarea
            id="intern-task-description"
            rows={3}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
            }}
            placeholder="Short instructions or goals for this task..."
            className="w-full p-3 text-xs border rounded-[8px] resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: errors.description ? 'var(--portal-status-danger)' : 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          />
          {errors.description && (
            <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
              {errors.description}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="intern-task-due"
            className="block text-xs font-medium mb-1"
            style={{ color: 'var(--portal-text-secondary)' }}
          >
            Due date (optional)
          </label>
          <input
            id="intern-task-due"
            type="date"
            min={mode === 'create' ? todayIso : undefined}
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: undefined }));
            }}
            className="w-full h-10 px-3 text-xs border rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: errors.dueDate ? 'var(--portal-status-danger)' : 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          />
          {errors.dueDate && (
            <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
              {errors.dueDate}
            </p>
          )}
        </div>

        <div>
          <ChecklistBuilder
            steps={steps}
            onChangeSteps={(next) => {
              setSteps(next);
              if (errors.steps) setErrors((prev) => ({ ...prev, steps: undefined }));
            }}
            maxSteps={INTERN_TASK_MAX_STEPS}
            idPrefix="intern-task-steps"
          />
          {errors.steps && (
            <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
              {errors.steps}
            </p>
          )}
        </div>

        {linksAvailable && (
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <label
                  htmlFor="intern-task-links-new-step"
                  className="block text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--portal-text-muted)' }}
                >
                  Links to submit
                </label>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                  Interns add a link for each one.
                </p>
              </div>
              <span className="text-xs font-mono shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                {linkSteps.length}/{INTERN_TASK_LINKS_MAX}
              </span>
            </div>

            <ChecklistBuilder
              steps={linkSteps}
              onChangeSteps={(next) => {
                if (mode === 'edit' && initialTask?.links) {
                  const nextIds = new Set(next.map((n) => n.id));
                  const removedSubmitted = initialTask.links.some(
                    (orig) => orig.url && !nextIds.has(orig.id)
                  );
                  if (
                    removedSubmitted &&
                    !confirm('An intern already submitted a link for this item. Remove it?')
                  ) {
                    return;
                  }
                }
                setLinkSteps(next);
                if (errors.links) setErrors((prev) => ({ ...prev, links: undefined }));
              }}
              showHeader={false}
              maxSteps={INTERN_TASK_LINKS_MAX}
              maxTitleLength={INTERN_TASK_LINK_LABEL_MAX}
              emptyText="No links required."
              addPlaceholder="Add a link name and press Enter"
              addButtonLabel="Add link"
              idPrefix="intern-task-links"
            />
            {errors.links && (
              <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
                {errors.links}
              </p>
            )}
          </div>
        )}

        {errors.submit && (
          <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
            {errors.submit}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 h-9 border rounded-[8px] text-xs font-medium cursor-pointer"
            style={{
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text-secondary)',
            }}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--portal-accent)',
              color: 'var(--portal-accent-contrast)',
            }}
          >
            {isSaving ? 'Saving...' : mode === 'create' ? 'Create task' : 'Save changes'}
          </button>
        </div>
      </form>
    </PortalModal>
  );
};
