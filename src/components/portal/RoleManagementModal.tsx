import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User as UserType, UserRoleTier, GroupId } from '../../types';
import { PortalModal } from './ui';

interface RoleManagementModalProps {
  user: UserType;
  onClose: () => void;
}

export const RoleManagementModal: React.FC<RoleManagementModalProps> = ({ user, onClose }) => {
  const { currentTier, groups, updateUserRoleWithAuth, updateUserSquadWithAuth, auditLogs, showToast } = useApp();
  const [selectedTier, setSelectedTier] = useState<UserRoleTier>(user.roleTier || 'member');
  const [selectedSquad, setSelectedSquad] = useState<GroupId | undefined>(user.groupId);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ success?: boolean; message?: string } | null>(null);

  if (currentTier !== 'ceo') {
    return (
      <PortalModal
        open
        onClose={onClose}
        labelledBy="role-access-prohibited-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 text-center border-[var(--p-danger-border)]"
      >
        <h3
          id="role-access-prohibited-title"
          className="font-bold text-lg text-[var(--text-heading)] mb-1"
        >
          Access Prohibited
        </h3>
        <p className="text-xs text-[var(--text-body)] mb-4">
          Only Executive CEO authority can distribute, promote, or alter user roles and permissions.
        </p>
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[var(--brand-teal)] text-white text-xs font-bold"
        >
          Dismiss
        </button>
      </PortalModal>
    );
  }

  const userAuditLogs = (auditLogs || []).filter(log => log.targetId === user.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setFeedback({ success: false, message: 'Please provide a mandatory justification reason for the audit log.' });
      return;
    }

    if (selectedTier !== user.roleTier) {
      const res = updateUserRoleWithAuth(user.id, selectedTier, reason);
      if (!res.success) {
        setFeedback({ success: false, message: res.error || 'Failed to update role tier.' });
        return;
      }
    }

    if (selectedSquad !== user.groupId) {
      const squadRes = updateUserSquadWithAuth(user.id, selectedSquad);
      if (!squadRes.success) {
        setFeedback({ success: false, message: squadRes.error || 'Failed to update squad.' });
        return;
      }
    }

    setFeedback({ success: true, message: `Successfully updated permissions and squad for ${user.name}.` });
    showToast(`Permissions and squad updated for ${user.name}.`, 'success', 'Role Updated');
    setTimeout(() => {
      onClose();
    }, 1000);
  };

  return (
    <PortalModal
      open
      onClose={onClose}
      labelledBy="role-management-modal-title"
      maxWidthClassName="max-w-xl"
      panelClassName="p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-[var(--brand-teal)]">{user.memberId}</span>
          </div>
          <h2
            id="role-management-modal-title"
            className="font-display font-extrabold text-lg text-[var(--text-heading)]"
          >
            Role & Permission Distribution: {user.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="p-1 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)]"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

        {feedback && (
          <div className={`mb-4 p-3 rounded-2xl text-xs font-semibold ${
            feedback.success
              ? 'bg-[var(--p-success-soft)] border border-[var(--p-success-border)] text-[var(--p-status-active)]'
              : 'bg-[var(--p-danger-soft)] border border-[var(--p-danger-border)] text-[var(--p-status-danger)]'
          }`}>
            {feedback.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {/* Role Tier Selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Assign Access Tier
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { 
                  tier: 'ceo' as UserRoleTier, 
                  title: 'CEO / Executive', 
                  desc: 'Root governance, team supervision, role management, platform controls.', 
                  color: 'border-[var(--p-info-border)] text-[var(--p-info)]' 
                },
                { 
                  tier: 'manager' as UserRoleTier, 
                  title: 'Operations Manager', 
                  desc: 'Lead intake, team allocation, applicants review, certificate issuing.', 
                  color: 'border-[var(--p-info-border)] text-[var(--p-info)]' 
                },
                { 
                  tier: 'group_leader' as UserRoleTier, 
                  title: 'Squad Group Leader', 
                  desc: 'Sanitized brief execution, sub-task manager, squad announcements.', 
                  color: 'border-[var(--p-border-strong)] text-[var(--p-accent-text)]' 
                },
                { 
                  tier: 'member' as UserRoleTier, 
                  title: 'Domain Specialist Member', 
                  desc: 'Task execution, staging deliverable submissions, verified credentials.', 
                  color: 'border-[var(--p-success-border)] text-[var(--p-status-active)]' 
                },
                { 
                  tier: 'intern' as UserRoleTier, 
                  title: 'Intern Specialist', 
                  desc: 'Learning tracks, supervised sprint tasks, skill development & mentorship.', 
                  color: 'border-[var(--p-warning-border)] text-[var(--p-status-locked)]' 
                },
              ].map((t) => {
                const isSelected = selectedTier === t.tier;
                return (
                  <div
                    key={t.tier}
                    onClick={() => setSelectedTier(t.tier)}
                    className={`p-3 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-[var(--brand-teal-subtle)] border-[var(--brand-teal)] shadow-md ring-1 ring-[var(--brand-teal)]/30'
                        : 'bg-[var(--bg-page)] border-[var(--border-subtle)] hover:border-[var(--brand-teal)]/40'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-xs text-[var(--text-heading)]">{t.title}</span>
                      </div>
                      <p className="text-[10px] text-[var(--text-muted)] leading-tight">{t.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Squad Allocation */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Squad Department Allocation
            </label>
            <select
              value={selectedSquad || ''}
              onChange={(e) => setSelectedSquad((e.target.value as GroupId) || undefined)}
              className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2.5 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
            >
              <option value="">No Specific Squad (General Staff)</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </div>

          {/* Mandatory Reason for Audit */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Mandatory Governance Justification (Audit Log)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Promoted to Tech Squad Leader following 6 successful high-load client project deliveries..."
              rows={2}
              required
              className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl p-3 text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
            />
          </div>

          {/* User Permission History Audit Log */}
          {userAuditLogs.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-subtle)]">
              <div className="text-[11px] font-bold text-[var(--text-muted)] mb-2">
                Historical Permission Audit Log
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 bg-[var(--bg-page)] p-2.5 rounded-2xl border border-[var(--border-subtle)] font-mono text-[10px] text-[var(--text-muted)]">
                {userAuditLogs.map((log) => (
                  <div key={log.id} className="pb-1 border-b border-[var(--border-subtle)] last:border-0">
                    <span className="text-[var(--text-heading)] font-semibold">{new Date(log.timestamp).toLocaleDateString()}</span>: {log.details}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
            >
              Authorize & Apply Role Change
            </button>
          </div>
        </form>
    </PortalModal>
  );
};
