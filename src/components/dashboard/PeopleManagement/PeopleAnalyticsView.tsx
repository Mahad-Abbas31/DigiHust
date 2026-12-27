import React from 'react';
import { useApp } from '../../../context/AppContext';
import { User } from '../../../types';
import { getUserAssignmentCounts } from '../../../lib/assignmentFilters';

interface PeopleAnalyticsViewProps {
  onSelectUser: (user: User) => void;
}

export const PeopleAnalyticsView: React.FC<PeopleAnalyticsViewProps> = ({ onSelectUser }) => {
  const { users, applicants, groups, assignments } = useApp();

  const totalHeadcount = users.length;
  const activeCount = users.filter((u) => u.status === 'active').length;
  const onLeaveCount = users.filter((u) => u.status === 'on_leave').length;

  const approvedApplicants = applicants.filter((a) => a.status === 'approved').length;
  const conversionRate = ((approvedApplicants / (applicants.length || 1)) * 100).toFixed(1);

  const completedAssignmentsCount = assignments.filter(
    (a) => a.status === 'completed' || a.status === 'paid'
  ).length;
  const activeAssignmentsCount = assignments.length - completedAssignmentsCount;

  const topSpecialists = [...users]
    .sort(
      (a, b) =>
        getUserAssignmentCounts(b.id, assignments).total -
        getUserAssignmentCounts(a.id, assignments).total
    )
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          className="p-5 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            Total Talent Pool
          </span>
          <p className="font-semibold text-2xl mt-1" style={{ color: 'var(--portal-text)' }}>
            {totalHeadcount}
          </p>
          <div className="flex items-center space-x-2 text-xs mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
            <span>{activeCount} Active</span>
            <span>·</span>
            <span>{onLeaveCount} Leave</span>
          </div>
        </div>

        <div
          className="p-5 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            Applicant Conversion
          </span>
          <p className="font-semibold text-2xl mt-1" style={{ color: 'var(--portal-text)' }}>
            {conversionRate}%
          </p>
          <p className="text-xs mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
            {approvedApplicants} approved to date
          </p>
        </div>

        <div
          className="p-5 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            Completed Assignments
          </span>
          <p className="font-semibold text-2xl mt-1 tabular-nums" style={{ color: 'var(--portal-text)' }}>
            {completedAssignmentsCount}
          </p>
          <p className="text-xs mt-1.5" style={{ color: 'var(--portal-text-muted)' }}>
            {activeAssignmentsCount} active right now
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Squad Headcount Distribution */}
        <div
          className="p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
            Squad Headcount Distribution
          </h3>
          <div className="space-y-3 pt-1">
            {groups.map((g) => {
              const count = users.filter((u) => u.groupId === g.id).length;
              const pct = ((count / (totalHeadcount || 1)) * 100).toFixed(0);

              return (
                <div key={g.id} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium" style={{ color: 'var(--portal-text-secondary)' }}>
                    <span>{g.name}</span>
                    <span style={{ color: 'var(--portal-text)' }}>{count} members ({pct}%)</span>
                  </div>
                  <div
                    className="w-full h-2 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--portal-surface-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: 'var(--portal-accent)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Community Performers */}
        <div
          className="p-5 border space-y-4"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-md)',
          }}
        >
          <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
            Most Active Specialists
          </h3>
          <div className="space-y-2.5 pt-1">
            {topSpecialists.map((specialist, idx) => (
              <div
                key={specialist.id}
                onClick={() => onSelectUser(specialist)}
                className="p-3 border flex items-center justify-between cursor-pointer dh-portal-card-hover"
                style={{
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  borderRadius: 'var(--portal-radius-sm)',
                }}
              >
                <div className="flex items-center space-x-3">
                  <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                    #{idx + 1}
                  </span>
                  <img
                    src={specialist.avatarUrl}
                    alt={specialist.name}
                    className="w-8 h-8 rounded-full object-cover border"
                    style={{ borderColor: 'var(--portal-border)' }}
                  />
                  <div>
                    <h4 className="font-medium text-xs" style={{ color: 'var(--portal-text)' }}>
                      {specialist.name}
                    </h4>
                    <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                      {specialist.title}
                    </p>
                  </div>
                </div>

                <span className="text-xs tabular-nums" style={{ color: 'var(--portal-text-secondary)' }}>
                  {(() => {
                    const total = getUserAssignmentCounts(specialist.id, assignments).total;
                    return `${total} ${total === 1 ? 'assignment' : 'assignments'}`;
                  })()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
