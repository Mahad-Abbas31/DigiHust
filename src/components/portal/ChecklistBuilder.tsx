import React, { useEffect, useState } from 'react';
import { ChevronUp, ChevronDown, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import type { SubTask } from '../../types';
import {
  MAX_CHECKLIST_STEPS,
  MAX_CHECKLIST_TITLE_LENGTH,
  addStep,
  moveStep,
  normalizeChecklistTitle,
  removeStep,
  renameStep,
} from '../../lib/checklistProgress';

export interface ChecklistBuilderProps {
  steps: SubTask[];
  onChangeSteps: (nextSteps: SubTask[]) => void | Promise<void>;
  disabled?: boolean;
  /** Optional leading element inside each row (e.g. checkbox in detail view). */
  renderLeading?: (step: SubTask, index: number) => React.ReactNode;
  /** Optional secondary line under the step title (e.g. completion metadata). */
  renderMeta?: (step: SubTask) => React.ReactNode;
  /** Controls whether the header + hint renders (default true). */
  showHeader?: boolean;
  /** Shows a quiet ghost "+ Add a step" row that opens the input on click/focus. */
  compactAddMode?: boolean;
  /** Incrementing signal to open and focus the add-step input externally. */
  focusAddSignal?: number;
  idPrefix?: string;
}

/**
 * Shared checklist step builder used in both assignment creation and detail management.
 */
export const ChecklistBuilder: React.FC<ChecklistBuilderProps> = ({
  steps,
  onChangeSteps,
  disabled = false,
  renderLeading,
  renderMeta,
  showHeader = true,
  compactAddMode = false,
  focusAddSignal = 0,
  idPrefix = 'checklist',
}) => {
  const [draftTitle, setDraftTitle] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(!compactAddMode);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!focusAddSignal) return;
    setIsAddOpen(true);
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`${idPrefix}-new-step`) as HTMLInputElement | null;
      el?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [focusAddSignal, idPrefix]);

  const atLimit = steps.length >= MAX_CHECKLIST_STEPS;

  const handleAdd = async () => {
    if (disabled || atLimit) return;
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setValidationError('Enter a step title before adding.');
      return;
    }
    if (trimmed.length > MAX_CHECKLIST_TITLE_LENGTH) {
      setValidationError(`Step title must be ${MAX_CHECKLIST_TITLE_LENGTH} characters or less.`);
      return;
    }
    const next = addStep(steps, trimmed);
    setDraftTitle('');
    setValidationError(null);
    await onChangeSteps(next);
  };

  const beginRename = (step: SubTask) => {
    if (disabled) return;
    setEditingId(step.id);
    setEditingTitle(step.title);
    setValidationError(null);
  };

  const commitRename = async (stepId: string) => {
    if (disabled) return;
    const clean = normalizeChecklistTitle(editingTitle);
    if (!clean) {
      setValidationError(`Step title must be 1-${MAX_CHECKLIST_TITLE_LENGTH} characters.`);
      return;
    }
    const existing = steps.find((s) => s.id === stepId);
    setEditingId(null);
    setEditingTitle('');
    setValidationError(null);
    if (existing && existing.title === clean) return;
    await onChangeSteps(renameStep(steps, stepId, clean));
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditingTitle('');
    setValidationError(null);
  };

  const handleMove = async (stepId: string, direction: 'up' | 'down') => {
    if (disabled) return;
    setValidationError(null);
    await onChangeSteps(moveStep(steps, stepId, direction));
  };

  const handleRemove = async (stepId: string) => {
    if (disabled) return;
    if (editingId === stepId) {
      setEditingId(null);
      setEditingTitle('');
    }
    setValidationError(null);
    await onChangeSteps(removeStep(steps, stepId));
  };

  return (
    <div className="space-y-3">
      {showHeader && (
        <div className="flex items-start justify-between gap-2">
          <div>
            <label
              htmlFor={`${idPrefix}-new-step`}
              className="block text-xs font-bold uppercase tracking-wider"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Checklist
            </label>
            <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
              Assignees tick these steps and the progress bar fills.
            </p>
          </div>
          <span
            className="text-xs font-mono shrink-0"
            style={{ color: 'var(--portal-text-muted)' }}
          >
            {steps.length}/{MAX_CHECKLIST_STEPS}
          </span>
        </div>
      )}

      {steps.length === 0 ? (
        <p className="text-xs py-1" style={{ color: 'var(--portal-text-muted)' }}>
          No steps yet. Add the first step.
        </p>
      ) : (
        <div className="space-y-1">
          {steps.map((step, index) => {
            const isEditing = editingId === step.id;
            const isCompleted = step.status === 'completed';

            return (
              <div
                key={step.id}
                className="dh-checklist-row flex items-center justify-between gap-2.5"
              >
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  {renderLeading ? (
                    renderLeading(step, index)
                  ) : (
                    <span
                      className="text-xs font-mono pt-0.5 shrink-0"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      {index + 1}.
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingTitle}
                          maxLength={MAX_CHECKLIST_TITLE_LENGTH}
                          autoFocus
                          onChange={(e) => setEditingTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              e.stopPropagation();
                              void commitRename(step.id);
                            } else if (e.key === 'Escape') {
                              e.preventDefault();
                              e.stopPropagation();
                              cancelRename();
                            }
                          }}
                          aria-label={`Edit step "${step.title}"`}
                          className="min-w-0 flex-1 px-2.5 py-1 text-xs border focus:outline-none"
                          style={{
                            backgroundColor: 'var(--portal-input-bg)',
                            borderColor: 'var(--portal-accent)',
                            borderRadius: 'var(--portal-radius-sm)',
                            color: 'var(--portal-text)',
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => void commitRename(step.id)}
                          aria-label="Save step title"
                          title="Save"
                          className="dh-checklist-icon-btn"
                          style={{ color: 'var(--portal-accent-text)' }}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRename}
                          aria-label="Cancel rename"
                          title="Cancel"
                          className="dh-checklist-icon-btn"
                          style={{ color: 'var(--portal-text-muted)' }}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div
                          className={`text-xs sm:text-[13px] font-normal leading-snug break-words ${
                            isCompleted ? 'line-through' : ''
                          }`}
                          style={{
                            color: isCompleted ? 'var(--portal-text-muted)' : 'var(--portal-text)',
                          }}
                        >
                          {step.title}
                        </div>
                        {renderMeta && renderMeta(step)}
                      </>
                    )}
                  </div>
                </div>

                {!isEditing && (
                  <div className="dh-checklist-row__actions shrink-0">
                    <button
                      type="button"
                      onClick={() => beginRename(step)}
                      disabled={disabled}
                      aria-label={`Rename "${step.title}"`}
                      title="Rename step"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMove(step.id, 'up')}
                      disabled={disabled || index === 0}
                      aria-label={`Move "${step.title}" up`}
                      title="Move up"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleMove(step.id, 'down')}
                      disabled={disabled || index === steps.length - 1}
                      aria-label={`Move "${step.title}" down`}
                      title="Move down"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemove(step.id)}
                      disabled={disabled}
                      aria-label={`Remove "${step.title}"`}
                      title="Delete step"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-status-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {validationError && (
        <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
          {validationError}
        </p>
      )}

      {compactAddMode && !isAddOpen ? (
        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          onFocus={() => setIsAddOpen(true)}
          disabled={disabled || atLimit}
          className="w-full min-h-[44px] px-3 py-2 text-left text-xs font-medium rounded-[10px] flex items-center gap-2 cursor-pointer transition-colors hover:bg-[var(--p-sidebar-pill-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>
            {atLimit ? `Maximum ${MAX_CHECKLIST_STEPS} steps reached` : 'Add a step'}
          </span>
        </button>
      ) : (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <input
            id={`${idPrefix}-new-step`}
            type="text"
            value={draftTitle}
            maxLength={MAX_CHECKLIST_TITLE_LENGTH}
            autoFocus={compactAddMode}
            disabled={disabled || atLimit}
            onChange={(e) => {
              setDraftTitle(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                void handleAdd();
              } else if (e.key === 'Escape' && compactAddMode) {
                e.preventDefault();
                e.stopPropagation();
                setDraftTitle('');
                setValidationError(null);
                setIsAddOpen(false);
              }
            }}
            placeholder={
              atLimit
                ? `Maximum ${MAX_CHECKLIST_STEPS} steps reached`
                : 'Step title (Enter to add)...'
            }
            className="flex-1 min-w-0 px-3 py-2 text-xs border focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
              color: 'var(--portal-text)',
            }}
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleAdd()}
              disabled={disabled || atLimit}
              className="px-3.5 py-2 text-xs font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Add step
            </button>
            {compactAddMode && (
              <button
                type="button"
                onClick={() => {
                  setDraftTitle('');
                  setValidationError(null);
                  setIsAddOpen(false);
                }}
                aria-label="Cancel adding step"
                className="px-2.5 py-2 text-xs font-medium border cursor-pointer"
                style={{
                  borderRadius: 'var(--portal-radius-sm)',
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
    </div>
  );
};
