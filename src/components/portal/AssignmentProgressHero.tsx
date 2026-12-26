import React from 'react';
import { Plus } from 'lucide-react';
import type { Assignment } from '../../types';
import {
  getChecklistProgress,
  getLatestChecklistActivity,
} from '../../lib/checklistProgress';
import { formatAssignmentDueDate, getDueRelativeTextColor } from '../../lib/assignmentCardMeta';
import { PortalProgressBar } from './ui';

export interface AssignmentProgressHeroProps {
  assignment: Assignment;
  canManageSubtasks: boolean;
  onAddFirstStep?: () => void;
}

export const AssignmentProgressHero: React.FC<AssignmentProgressHeroProps> = ({
  assignment,
  canManageSubtasks,
  onAddFirstStep,
}) => {
  const { done, total, percent } = getChecklistProgress(assignment);
  const dueMeta = formatAssignmentDueDate(
    assignment.sanitizedBrief?.deadline,
    assignment.status
  );
  const lastUpdate = getLatestChecklistActivity(assignment.subTasks);
  const remaining = Math.max(0, total - done);

  return (
    <section
      aria-label="Assignment progress"
      className="border p-6"
      style={{
        backgroundColor: 'var(--p-surface-subtle)',
        borderColor: 'var(--portal-border)',
        borderRadius: '12px',
      }}
    >
      {total === 0 ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Progress
            </div>
            <p className="text-[15px] leading-6" style={{ color: 'var(--portal-text-muted)' }}>
              No checklist yet
            </p>
          </div>

          {canManageSubtasks && onAddFirstStep && (
            <button
              type="button"
              onClick={onAddFirstStep}
              className="inline-flex items-center gap-1.5 px-3.5 h-8 text-xs font-medium border self-start sm:self-auto cursor-pointer transition-colors hover:bg-[var(--portal-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
              style={{
                borderRadius: '8px',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-accent-text)',
                backgroundColor: 'var(--portal-surface)',
              }}
            >
              <Plus className="w-[18px] h-[18px]" />
              <span>Add first step</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-3">
            <div
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: 'var(--portal-text-muted)' }}
            >
              Progress
            </div>

            <PortalProgressBar
              variant="hero"
              value={percent}
              caption={`${done} of ${total} ${total === 1 ? 'step' : 'steps'} complete`}
              label={`${assignment.sanitizedBrief?.title || 'Assignment'} completion (${done} of ${total} steps complete)`}
            />
          </div>

          {/* Due / Remaining / Last Update */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
            <div className="space-y-1">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                Due
              </div>
              <div
                className="text-sm font-medium tabular-nums"
                style={{ color: 'var(--portal-due-date-text)' }}
              >
                {dueMeta.shortDate}
              </div>
              {dueMeta.relativeText && (
                <div
                  className="text-xs tabular-nums"
                  style={{
                    color: getDueRelativeTextColor(dueMeta.tone),
                  }}
                >
                  {dueMeta.relativeText}
                </div>
              )}
            </div>

            <div className="space-y-1">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                Remaining
              </div>
              <div
                className="text-sm font-medium tabular-nums"
                style={{ color: 'var(--portal-text)' }}
              >
                {remaining} {remaining === 1 ? 'step' : 'steps'}
              </div>
            </div>

            <div className="space-y-1">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                Last update
              </div>
              <div
                className="text-sm font-medium break-words"
                style={{ color: 'var(--portal-text)' }}
              >
                {lastUpdate}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
