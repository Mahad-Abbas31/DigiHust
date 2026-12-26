import React from 'react';
import { useApp } from '../../../context/AppContext';
import { User } from '../../../types';
import { Tag } from '../../portal/ui';
import { getUserAssignmentCounts } from '../../../lib/assignmentFilters';

interface SquadMatrixViewProps {
  onSelectUser: (user: User) => void;
}

export const SquadMatrixView: React.FC<SquadMatrixViewProps> = ({ onSelectUser }) => {
  const { groups, users, projects, assignments } = useApp();

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {groups.map((group) => {
          const leader = users.find((u) => u.id === group.leaderId) || users.find((u) => u.groupId === group.id && (u.role === 'group_leader' || u.roleTier === 'group_leader'));
          const squadMembers = users.filter((u) => (u.groupId === group.id || (!u.groupId && group.id === 'tech')) && u.id !== leader?.id && u.roleTier !== 'ceo' && !u.isCeoMaster);
          const activeProjects = projects.filter((p) => p.groupId === group.id && p.status !== 'paid');

          return (
            <div
              key={group.id}
              className="p-6 border flex flex-col justify-between space-y-6 dh-portal-card-hover"
              style={{
                backgroundColor: 'var(--portal-surface)',
                borderColor: 'var(--portal-border)',
                borderRadius: 'var(--portal-radius-md)',
                boxShadow: 'var(--portal-shadow-sm)',
              }}
            >
              <div>
                {/* Squad Header */}
                <div
                  className="flex items-center justify-between pb-4 border-b"
                  style={{ borderColor: 'var(--portal-border)' }}
                >
                  <div>
                    <h3 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                      {group.name}
                    </h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                      {group.description}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs block" style={{ color: 'var(--portal-text-muted)' }}>
                      Active Projects
                    </span>
                    <span className="font-semibold text-sm" style={{ color: 'var(--portal-text)' }}>
                      {activeProjects.length} Sprints
                    </span>
                  </div>
                </div>

                {/* Group Leader Spotlight */}
                {leader && (
                  <div
                    className="mt-4 p-3.5 border flex items-center justify-between gap-4"
                    style={{
                      backgroundColor: 'var(--portal-bg)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-sm)',
                    }}
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={leader.avatarUrl}
                        alt={leader.name}
                        className="w-10 h-10 rounded-full object-cover border"
                        style={{ borderColor: 'var(--portal-border)' }}
                      />
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                            Group Leader
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm" style={{ color: 'var(--portal-text)' }}>
                          {leader.name}
                        </h4>
                        <p className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                          {leader.title}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectUser(leader)}
                      className="px-3 py-1.5 border text-xs font-medium cursor-pointer"
                      style={{
                        borderRadius: 'var(--portal-radius-sm)',
                        backgroundColor: 'var(--portal-surface)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      Inspect
                    </button>
                  </div>
                )}

                {/* Squad Members Roster */}
                <div className="mt-4 space-y-2.5">
                  <div
                    className="flex items-center justify-between text-xs font-medium"
                    style={{ color: 'var(--portal-text-muted)' }}
                  >
                    <span>Squad Specialists ({squadMembers.length})</span>
                    <span>Projects</span>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto py-1 px-0.5 pr-1.5 -mx-0.5">
                    {squadMembers.map((member) => (
                      <div
                        key={member.id}
                        onClick={() => onSelectUser(member)}
                        className="p-2.5 border flex items-center justify-between cursor-pointer text-xs dh-portal-card-hover"
                        style={{
                          backgroundColor: 'var(--portal-surface)',
                          borderColor: 'var(--portal-border)',
                          borderRadius: 'var(--portal-radius-sm)',
                        }}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <img
                            src={member.avatarUrl}
                            alt={member.name}
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium truncate" style={{ color: 'var(--portal-text)' }}>
                              {member.name}
                            </p>
                            <p className="text-xs truncate" style={{ color: 'var(--portal-text-muted)' }}>
                              {member.title}
                            </p>
                          </div>
                        </div>

                        <span className="tabular-nums text-xs shrink-0" style={{ color: 'var(--portal-text-secondary)' }}>
                          {getUserAssignmentCounts(member.id, assignments).total}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Specialties Strip */}
              <div
                className="pt-3 border-t flex flex-wrap gap-1.5"
                style={{ borderColor: 'var(--portal-border)' }}
              >
                {group.specialties.map((s) => (
                  <Tag key={s}>{s}</Tag>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
