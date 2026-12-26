import React from 'react';
import type { Group, GroupId, SubTask, User } from '../../types';
import {
  ASSIGNMENT_CURRENCY_OPTIONS,
  getTodayIsoDate,
  type AssignmentValidationErrors,
} from '../../lib/assignmentEditHelpers';
import { AssignmentTeamPicker } from './AssignmentTeamPicker';
import { DeliverablesBuilder } from './DeliverablesBuilder';
import { ChecklistBuilder } from './ChecklistBuilder';

export interface AssignmentFormFieldsProps {
  idPrefix: string;
  groups: Group[];
  users: User[];
  squadLeaders: User[];

  title: string;
  onChangeTitle: (value: string) => void;
  clientName: string;
  onChangeClientName: (value: string) => void;
  clientCompany: string;
  onChangeClientCompany: (value: string) => void;
  clientEmail: string;
  onChangeClientEmail: (value: string) => void;
  totalBudget: string;
  onChangeTotalBudget: (value: string) => void;
  totalBudgetCurrency: string;
  onChangeTotalBudgetCurrency: (value: string) => void;
  budgetHint?: string;

  squad: GroupId;
  onChangeSquad: (value: GroupId) => void;
  leaderId: string;
  onChangeLeaderId: (value: string) => void;
  deadline: string;
  onChangeDeadline: (value: string) => void;
  deadlineHint?: string;
  deadlineStatusNote?: { tone: 'ok' | 'warning'; text: string };
  lateConfirmChecked?: boolean;
  onChangeLateConfirmChecked?: (checked: boolean) => void;

  selectedMembers: string[];
  onChangeSelectedMembers: (ids: string[]) => void;

  scope: string;
  onChangeScope: (value: string) => void;
  scopeWarning?: string;

  deliverables: string[];
  onChangeDeliverables: (items: string[]) => void;

  steps: SubTask[];
  onChangeSteps: (steps: SubTask[]) => void;

  errors: AssignmentValidationErrors;
  disabled?: boolean;
  extraContent?: React.ReactNode;
}

/**
 * Reusable assignment form fields shared by "New Assignment" and "Convert to Sprint".
 */
export const AssignmentFormFields: React.FC<AssignmentFormFieldsProps> = ({
  idPrefix,
  groups,
  users,
  squadLeaders,
  title,
  onChangeTitle,
  clientName,
  onChangeClientName,
  clientCompany,
  onChangeClientCompany,
  clientEmail,
  onChangeClientEmail,
  totalBudget,
  onChangeTotalBudget,
  totalBudgetCurrency,
  onChangeTotalBudgetCurrency,
  budgetHint,
  squad,
  onChangeSquad,
  leaderId,
  onChangeLeaderId,
  deadline,
  onChangeDeadline,
  deadlineHint,
  deadlineStatusNote,
  lateConfirmChecked = false,
  onChangeLateConfirmChecked,
  selectedMembers,
  onChangeSelectedMembers,
  scope,
  onChangeScope,
  scopeWarning,
  deliverables,
  onChangeDeliverables,
  steps,
  onChangeSteps,
  errors,
  disabled = false,
  extraContent,
}) => {
  const todayIso = getTodayIsoDate();

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor={`${idPrefix}-title`}
          className="block text-xs font-bold uppercase tracking-wider mb-1"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          Project title <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
        </label>
        <input
          id={`${idPrefix}-title`}
          type="text"
          value={title}
          disabled={disabled}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="e.g. Company website redesign"
          className="w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--portal-input-bg)',
            borderColor: errors.title ? 'var(--portal-status-danger)' : 'var(--portal-border)',
            color: 'var(--portal-text)',
          }}
        />
        {errors.title && (
          <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
            {errors.title}
          </p>
        )}
      </div>

      {/* Client Info (CEO & Manager only) */}
      <div
        className="p-4 rounded-2xl border space-y-3"
        style={{
          backgroundColor: 'var(--p-info-soft)',
          borderColor: 'var(--p-info-border)',
        }}
      >
        <div className="text-[11px] font-bold" style={{ color: 'var(--p-info)' }}>
          Client details (CEO & Manager only)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`${idPrefix}-client-name`}
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Client name
            </label>
            <input
              id={`${idPrefix}-client-name`}
              type="text"
              value={clientName}
              disabled={disabled}
              onChange={(e) => onChangeClientName(e.target.value)}
              placeholder="Client name"
              className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
          </div>
          <div>
            <label
              htmlFor={`${idPrefix}-client-company`}
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Client company
            </label>
            <input
              id={`${idPrefix}-client-company`}
              type="text"
              value={clientCompany}
              disabled={disabled}
              onChange={(e) => onChangeClientCompany(e.target.value)}
              placeholder="Company name"
              className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor={`${idPrefix}-client-email`}
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Client email
            </label>
            <input
              id={`${idPrefix}-client-email`}
              type="email"
              value={clientEmail}
              disabled={disabled}
              onChange={(e) => onChangeClientEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full border rounded-xl px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: errors.clientEmail ? 'var(--portal-status-danger)' : 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            />
            {errors.clientEmail && (
              <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                {errors.clientEmail}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-budget`}
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Budget
            </label>
            <div className="flex items-center gap-2">
              <select
                id={`${idPrefix}-currency`}
                aria-label="Budget currency"
                value={totalBudgetCurrency}
                disabled={disabled}
                onChange={(e) => onChangeTotalBudgetCurrency(e.target.value)}
                className="border rounded-xl px-2.5 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] shrink-0 cursor-pointer disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                {ASSIGNMENT_CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                id={`${idPrefix}-budget`}
                type="text"
                inputMode="decimal"
                value={totalBudget}
                disabled={disabled}
                onChange={(e) => onChangeTotalBudget(e.target.value)}
                placeholder="Optional"
                className="flex-1 min-w-0 border rounded-xl px-3 py-2 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: errors.totalBudget ? 'var(--portal-status-danger)' : 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
            </div>
            {budgetHint && (
              <p className="mt-1 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                Client asked for: {budgetHint}
              </p>
            )}
            {errors.totalBudget && (
              <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
                {errors.totalBudget}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor={`${idPrefix}-squad`}
            className="block text-xs font-bold uppercase tracking-wider mb-1"
            style={{ color: 'var(--portal-text-muted)' }}
          >
            Department <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
          </label>
          <select
            id={`${idPrefix}-squad`}
            value={squad}
            disabled={disabled}
            onChange={(e) => onChangeSquad(e.target.value as GroupId)}
            className="w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: errors.squad ? 'var(--portal-status-danger)' : 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          {errors.squad && (
            <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
              {errors.squad}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-lead`}
            className="block text-xs font-bold uppercase tracking-wider mb-1"
            style={{ color: 'var(--portal-text-muted)' }}
          >
            Team lead{' '}
            <span className="text-[10px] font-normal lowercase" style={{ color: 'var(--portal-text-muted)' }}>
              (optional)
            </span>
          </label>
          <select
            id={`${idPrefix}-lead`}
            value={leaderId}
            disabled={disabled}
            onChange={(e) => onChangeLeaderId(e.target.value)}
            className="w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--portal-input-bg)',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text)',
            }}
          >
            <option value="">No team lead (manage directly)</option>
            {squadLeaders.map((ldr) => (
              <option key={ldr.id} value={ldr.id}>
                {ldr.name} ({ldr.title})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-deadline`}
          className="block text-xs font-bold uppercase tracking-wider mb-1"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          Deadline <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
        </label>
        <input
          id={`${idPrefix}-deadline`}
          type="date"
          min={todayIso}
          value={deadline}
          disabled={disabled}
          onChange={(e) => onChangeDeadline(e.target.value)}
          className="w-full border rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--portal-input-bg)',
            borderColor: errors.deadline ? 'var(--portal-status-danger)' : 'var(--portal-border)',
            color: 'var(--portal-text)',
          }}
        />
        {deadlineHint && (
          <p className="mt-1.5 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
            {deadlineHint}
          </p>
        )}
        {deadlineStatusNote && (
          <p
            className="mt-1 text-xs font-medium"
            role={deadlineStatusNote.tone === 'warning' ? 'alert' : undefined}
            style={{
              color:
                deadlineStatusNote.tone === 'warning'
                  ? 'var(--portal-status-locked)'
                  : 'var(--portal-status-active)',
            }}
          >
            {deadlineStatusNote.text}
          </p>
        )}
        {deadlineStatusNote?.tone === 'warning' && onChangeLateConfirmChecked && (
          <label
            className="mt-2 inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none"
            style={{ color: 'var(--portal-text)' }}
          >
            <input
              type="checkbox"
              checked={lateConfirmChecked}
              disabled={disabled}
              onChange={(e) => onChangeLateConfirmChecked(e.target.checked)}
              className="w-4 h-4 rounded cursor-pointer"
              style={{ accentColor: 'var(--portal-accent)' }}
            />
            <span>Create it anyway</span>
          </label>
        )}
        {errors.deadline && (
          <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
            {errors.deadline}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-team-picker`}
          className="block text-xs font-bold uppercase tracking-wider mb-1"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          Team members
        </label>
        <AssignmentTeamPicker
          id={`${idPrefix}-team-picker`}
          users={users}
          value={selectedMembers}
          onChange={onChangeSelectedMembers}
          excludeUserId={leaderId}
          squadFilter={squad}
        />
      </div>

      <div>
        <label
          htmlFor={`${idPrefix}-scope`}
          className="block text-xs font-bold uppercase tracking-wider mb-1"
          style={{ color: 'var(--portal-text-muted)' }}
        >
          Project details <span style={{ color: 'var(--portal-status-danger)' }}>*</span>
        </label>
        <textarea
          id={`${idPrefix}-scope`}
          value={scope}
          disabled={disabled}
          onChange={(e) => onChangeScope(e.target.value)}
          placeholder="Describe what the team needs to build or deliver."
          rows={4}
          className="w-full border rounded-xl p-3 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] disabled:opacity-60"
          style={{
            backgroundColor: 'var(--portal-input-bg)',
            borderColor: errors.scope ? 'var(--portal-status-danger)' : 'var(--portal-border)',
            color: 'var(--portal-text)',
          }}
        />
        {scopeWarning && (
          <p className="mt-1 text-xs font-medium" style={{ color: 'var(--portal-status-locked)' }}>
            {scopeWarning}
          </p>
        )}
        {errors.scope && (
          <p className="mt-1 text-xs" style={{ color: 'var(--portal-status-danger)' }}>
            {errors.scope}
          </p>
        )}
      </div>

      <div
        className="p-3.5 border rounded-2xl"
        style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-surface)' }}
      >
        <DeliverablesBuilder
          items={deliverables}
          onChangeItems={onChangeDeliverables}
          squadId={squad}
          error={errors.deliverables}
          disabled={disabled}
          idPrefix={`${idPrefix}-deliverables`}
        />
      </div>

      <div
        className="p-3.5 border rounded-2xl"
        style={{ borderColor: 'var(--portal-border)', backgroundColor: 'var(--portal-surface)' }}
      >
        <ChecklistBuilder
          steps={steps}
          onChangeSteps={onChangeSteps}
          disabled={disabled}
          idPrefix={`${idPrefix}-checklist`}
        />
      </div>

      {extraContent}
    </div>
  );
};
