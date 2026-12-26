import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import type { GroupId } from '../../types';
import {
  MAX_ASSIGNMENT_DELIVERABLE_LENGTH,
  MAX_ASSIGNMENT_DELIVERABLES,
  getDeliverableSuggestionsForSquad,
} from '../../lib/assignmentEditHelpers';

export interface DeliverablesBuilderProps {
  items: string[];
  onChangeItems: (nextItems: string[]) => void;
  squadId?: GroupId | string;
  disabled?: boolean;
  error?: string;
  idPrefix?: string;
}

/**
 * Reusable deliverable items builder with department-based suggestion chips,
 * inline rename, reordering, and length/count guards (max 15 items, 1-120 chars).
 */
export const DeliverablesBuilder: React.FC<DeliverablesBuilderProps> = ({
  items,
  onChangeItems,
  squadId,
  disabled = false,
  error,
  idPrefix = 'deliverables',
}) => {
  const [draftItem, setDraftItem] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const atLimit = items.length >= MAX_ASSIGNMENT_DELIVERABLES;
  const usedLower = new Set(items.map((item) => item.trim().toLowerCase()));
  const suggestions = getDeliverableSuggestionsForSquad(squadId).filter(
    (chip) => !usedLower.has(chip.trim().toLowerCase())
  );

  const tryAppendItem = (raw: string): boolean => {
    if (disabled) return false;
    const clean = raw.trim();
    if (!clean) {
      setInputError('Enter an item before adding.');
      return false;
    }
    if (clean.length > MAX_ASSIGNMENT_DELIVERABLE_LENGTH) {
      setInputError(`Keep each item under ${MAX_ASSIGNMENT_DELIVERABLE_LENGTH} characters.`);
      return false;
    }
    if (items.length >= MAX_ASSIGNMENT_DELIVERABLES) {
      setInputError(`You can add up to ${MAX_ASSIGNMENT_DELIVERABLES} items.`);
      return false;
    }
    if (usedLower.has(clean.toLowerCase())) {
      setInputError('That item is already listed.');
      return false;
    }
    onChangeItems([...items, clean]);
    setInputError(null);
    return true;
  };

  const handleAdd = () => {
    if (tryAppendItem(draftItem)) {
      setDraftItem('');
    }
  };

  const handleAddSuggestion = (chip: string) => {
    if (disabled || atLimit) return;
    tryAppendItem(chip);
  };

  const beginRename = (idx: number) => {
    if (disabled) return;
    setEditingIdx(idx);
    setEditingText(items[idx] || '');
    setInputError(null);
  };

  const commitRename = (idx: number) => {
    if (disabled) return;
    const clean = editingText.trim();
    if (!clean || clean.length > MAX_ASSIGNMENT_DELIVERABLE_LENGTH) {
      setInputError(`Item must be 1-${MAX_ASSIGNMENT_DELIVERABLE_LENGTH} characters.`);
      return;
    }
    const isDuplicateOther = items.some(
      (item, i) => i !== idx && item.trim().toLowerCase() === clean.toLowerCase()
    );
    if (isDuplicateOther) {
      setInputError('That item is already listed.');
      return;
    }
    onChangeItems(items.map((item, i) => (i === idx ? clean : item)));
    setEditingIdx(null);
    setEditingText('');
    setInputError(null);
  };

  const cancelRename = () => {
    setEditingIdx(null);
    setEditingText('');
    setInputError(null);
  };

  const moveItem = (idx: number, dir: 'up' | 'down') => {
    if (disabled) return;
    const target = dir === 'up' ? idx - 1 : idx + 1;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const temp = next[idx];
    next[idx] = next[target];
    next[target] = temp;
    setInputError(null);
    onChangeItems(next);
  };

  const removeItem = (idx: number) => {
    if (disabled) return;
    if (editingIdx === idx) {
      setEditingIdx(null);
      setEditingText('');
    } else if (editingIdx !== null && editingIdx > idx) {
      setEditingIdx(editingIdx - 1);
    }
    setInputError(null);
    onChangeItems(items.filter((_, i) => i !== idx));
  };

  const combinedError = inputError || error;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <label
          htmlFor={`${idPrefix}-new-item`}
          className="block text-xs font-bold uppercase tracking-wider"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          What will be delivered{' '}
          <span className="text-[10px] font-normal lowercase" style={{ color: 'var(--portal-text-muted)' }}>
            (optional)
          </span>
        </label>
        <span
          className="text-xs font-mono shrink-0"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          {items.length}/{MAX_ASSIGNMENT_DELIVERABLES}
        </span>
      </div>

      {suggestions.length > 0 && !atLimit && (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Suggested items">
          {suggestions.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={disabled || atLimit}
              onClick={() => handleAddSuggestion(chip)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded-full cursor-pointer transition-colors hover:bg-[var(--portal-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: 'var(--p-surface-subtle)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text-secondary)',
              }}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{chip}</span>
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-xs py-0.5" style={{ color: 'var(--portal-text-muted)' }}>
          Nothing listed yet. Pick a suggestion or add your own below.
        </p>
      ) : (
        <div className="space-y-1">
          {items.map((item, idx) => {
            const isEditing = editingIdx === idx;
            return (
              <div
                key={`${idx}-${item}`}
                className={`dh-checklist-row ${!isEditing ? 'dh-checklist-row--has-actions' : ''}`.trim()}
              >
                <div className="dh-checklist-row__leading">
                  <span
                    className="text-xs font-mono pt-0.5 shrink-0"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    {idx + 1}.
                  </span>
                </div>

                <div className="dh-checklist-row__content">
                  {isEditing ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={editingText}
                        maxLength={MAX_ASSIGNMENT_DELIVERABLE_LENGTH}
                        autoFocus
                        onChange={(e) => setEditingText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            commitRename(idx);
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            cancelRename();
                          }
                        }}
                        aria-label={`Edit item "${item}"`}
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
                        onClick={() => commitRename(idx)}
                        aria-label="Save item"
                        title="Save"
                        className="dh-checklist-icon-btn"
                        style={{ color: 'var(--portal-accent-text)' }}
                      >
                        <Check className="w-[18px] h-[18px]" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelRename}
                        aria-label="Cancel rename"
                        title="Cancel"
                        className="dh-checklist-icon-btn"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        <X className="w-[18px] h-[18px]" />
                      </button>
                    </div>
                  ) : (
                    <div
                      className="dh-checklist-row__title text-sm font-normal"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      {item}
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <div className="dh-checklist-row__actions">
                    <button
                      type="button"
                      onClick={() => beginRename(idx)}
                      disabled={disabled}
                      aria-label={`Rename "${item}"`}
                      title="Rename item"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <Pencil className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 'up')}
                      disabled={disabled || idx === 0}
                      aria-label={`Move "${item}" up`}
                      title="Move up"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <ChevronUp className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveItem(idx, 'down')}
                      disabled={disabled || idx === items.length - 1}
                      aria-label={`Move "${item}" down`}
                      title="Move down"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      <ChevronDown className="w-[18px] h-[18px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      disabled={disabled}
                      aria-label={`Remove "${item}"`}
                      title="Remove item"
                      className="dh-checklist-icon-btn"
                      style={{ color: 'var(--portal-status-danger)' }}
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {combinedError && (
        <p className="text-xs" role="alert" style={{ color: 'var(--portal-status-danger)' }}>
          {combinedError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
        <input
          id={`${idPrefix}-new-item`}
          type="text"
          value={draftItem}
          maxLength={MAX_ASSIGNMENT_DELIVERABLE_LENGTH}
          disabled={disabled || atLimit}
          onChange={(e) => {
            setDraftItem(e.target.value);
            if (inputError) setInputError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              handleAdd();
            }
          }}
          placeholder={
            atLimit
              ? `Maximum ${MAX_ASSIGNMENT_DELIVERABLES} items reached`
              : 'Add an item to deliver and press Enter'
          }
          className="flex-1 min-w-0 px-3 py-2 text-xs border focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--portal-input-bg)',
            borderColor: 'var(--portal-border)',
            borderRadius: '8px',
            color: 'var(--portal-text)',
          }}
        />
        <button
          type="button"
          onClick={handleAdd}
          disabled={disabled || atLimit}
          className="px-3.5 h-8 text-xs font-medium shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            borderRadius: '8px',
            backgroundColor: 'var(--portal-accent)',
            color: 'var(--portal-accent-contrast)',
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
};
