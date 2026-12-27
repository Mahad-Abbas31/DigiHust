import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type { InternTask, SubTask, User } from '../../types';
import {
  INTERN_TASK_DESCRIPTION_MAX,
  INTERN_TASK_MAX_STEPS,
  INTERN_TASK_TITLE_MAX,
  getTodayLocalIsoDate,
  isInternUser,
  validateInternTaskDescription,
  validateInternTaskDueDate,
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
  defaultInternId?: string;
  onClose: () => void;
  onCreate: (input: {
    internUserId: string;
    title: string;
    description: string | null;
    dueDate: string | null;
    steps: ReadonlyArray<{ title: string }>;
  }) => Promise<{ success: boolean; error?: string }>;
  onUpdate: (
    taskId: string,
    fields: { title: string; description: string | null; dueDate: string | null },
    nextSteps: ReadonlyArray<{ id?: string; title: string }>
  ) => Promise<{ success: boolean; error?: string }>;
}

interface FormErrors {
  intern?: string;
  title?: string;
  description?: string;
  dueDate?: string;
  steps?: string;
  submit?: string;
}

export const InternTaskFormModal: React.FC<InternTaskFormModalProps> = ({
  open,
  mode,
  initialTask,
  internOptions,
  defaultInternId = '',
  onClose,
  onCreate,
  onUpdate,
}) => {
  const [internUserId, setInternUserId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [steps, setSteps] = useState<SubTask[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);

  const todayIso = getTodayLocalIsoDate();

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setIsSaving(false);
    if (mode === 'edit' && initialTask) {
      setInternUserId(initialTask.internUserId);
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
      return;
    }

    const fallbackIntern =
      internOptions.find((u) => u.id === defaultInternId)?.id || internOptions[0]?.id || '';
    setInternUserId(fallbackIntern);
    setTitle('');
    setDescription('');
    setDueDate('');
    setSteps([]);
  }, [open, mode, initialTask, internOptions, defaultInternId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const nextErrors: FormErrors = {};

    if (mode === 'create') {
      const chosen = internOptions.find((u) => u.id === internUserId);
      if (!chosen || !isInternUser(chosen)) {
        nextErrors.intern = 'Choose an intern.';
      }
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
    }

    setIsSaving(true);
    setErrors({});

    const res =
      mode === 'create'
        ? await onCreate({
            internUserId,
            title: titleCheck.ok ? titleCheck.value : title.trim(),
            description: descCheck.ok ? descCheck.value : null,
            dueDate: dueCheck.ok ? dueCheck.value : null,
            steps: steps.map((s) => ({ title: s.title.trim() })),
          })
        : await onUpdate(
            initialTask!.id,
            {
              title: titleCheck.ok ? titleCheck.value : title.trim(),
              description: descCheck.ok ? descCheck.value : null,
              dueDate: dueCheck.ok ? dueCheck.value : null,
            },
            steps.map((s) => ({ id: s.id, title: s.title.trim() }))
          );

    setIsSaving(false);
    if (!res.success) {
      setErrors({ submit: res.error || 'Could not save task.' });
      return;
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
        {mode === 'create' && (
          <div>
            <label
              htmlFor="intern-task-intern"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-secondary)' }}
            >
              Intern *
            </label>
            {internOptions.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                No interns found in your scope.
              </p>
            ) : (
              <select
                id="intern-task-intern"
                value={internUserId}
                onChange={(e) => {
                  setInternUserId(e.target.value);
                  if (errors.intern) setErrors((prev) => ({ ...prev, intern: undefined }));
                }}
                className="w-full h-10 px-3 text-xs border rounded-[8px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: errors.intern ? 'var(--portal-status-danger)' : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                <option value="">Select intern...</option>
                {internOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} {u.memberId ? `(${u.memberId})` : ''}
                  </option>
                ))}
              </select>
            )}
            {errors.intern && (
              <p className="text-xs mt-1" style={{ color: 'var(--portal-status-danger)' }}>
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
