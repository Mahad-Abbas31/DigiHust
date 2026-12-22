import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '../../../context/AppContext';
import { User } from '../../../types';
import { PeopleDirectory } from './PeopleDirectory';
import { UserProfileDrawer } from './UserProfileDrawer';
import { ApplicantWorkflowQueue } from './ApplicantWorkflowQueue';
import { SquadMatrixView } from './SquadMatrixView';
import { SplitConfigurationView } from './SplitConfigurationView';
import { PeopleAnalyticsView } from './PeopleAnalyticsView';
import { QuickInviteModal } from './QuickInviteModal';

export const PeopleManagementPanel: React.FC = () => {
  const { currentUser, applicants } = useApp();

  if (!currentUser) return null;

  const isManagement = currentUser.role === 'management';
  const isLeader = currentUser.role === 'group_leader';

  const [activeTab, setActiveTab] = useState<'directory' | 'applicants' | 'squads' | 'splits' | 'analytics'>('directory');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  const pendingApplicantsCount = applicants.filter((a) => a.status === 'pending').length;

  const tabs = [
    { id: 'directory', label: 'People Directory' },
    {
      id: 'applicants',
      label: 'Applicant Queue',
      badge: pendingApplicantsCount > 0 ? pendingApplicantsCount : undefined,
    },
    { id: 'squads', label: 'Squad Matrix' },
    ...(isManagement
      ? [
          { id: 'splits', label: 'Split Overrides' },
          { id: 'analytics', label: 'Analytics' },
        ]
      : []),
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8 space-y-8">

      {/* Top Banner & Active Persona Switcher */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-[10px] font-extrabold px-3 py-1 rounded-full bg-[var(--brand-teal)]/20 text-[var(--text-heading)] border border-[var(--brand-teal)]/40 uppercase tracking-widest">
              Unified People & Community Admin
            </span>
            <span className="text-xs text-[var(--text-muted)]">
              Role: <strong className="text-[var(--text-heading)] uppercase font-bold">{currentUser.role.replace('_', ' ')}</strong>
            </span>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[var(--text-heading)]">
            Community Ecosystem & Talent Suite
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-body)] max-w-2xl mt-1.5 leading-relaxed">
            Manage domain specialists, applicant review workflows, squad leadership hierarchies, and customized financial split overrides from one unified console.
          </p>
        </div>

        {/* Invite Action */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          {isManagement && (
            <button
              onClick={() => setIsInviteOpen(true)}
              className="px-5 py-3 rounded-2xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-lg shadow-md transition-all cursor-pointer"
            >
              Invite Talent
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs with Spring Active Pill */}
      <div className="flex items-center space-x-2 p-1.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`relative px-4 py-2.5 rounded-xl text-xs font-bold flex items-center space-x-2 transition-colors whitespace-nowrap ${
                isActive ? 'text-white' : 'text-[var(--text-muted)] hover:text-[var(--text-body)]'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeAdminTab"
                  className="absolute inset-0 bg-[var(--brand-teal)] rounded-xl shadow-md"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                />
              )}
              <span className="relative z-10">{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="relative z-10 px-1.5 py-0.2 rounded-full bg-[var(--p-warning-soft)] border border-[var(--p-warning-border)] text-[var(--p-status-locked)] font-black text-[10px]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {activeTab === 'directory' && (
          <PeopleDirectory
            onSelectUser={(u) => setSelectedUser(u)}
            onOpenQuickInvite={() => setIsInviteOpen(true)}
          />
        )}

        {activeTab === 'applicants' && <ApplicantWorkflowQueue />}

        {activeTab === 'squads' && (
          <SquadMatrixView onSelectUser={(u) => setSelectedUser(u)} />
        )}

        {activeTab === 'splits' && isManagement && (
          <SplitConfigurationView onSelectUser={(u) => setSelectedUser(u)} />
        )}

        {activeTab === 'analytics' && isManagement && (
          <PeopleAnalyticsView onSelectUser={(u) => setSelectedUser(u)} />
        )}
      </div>

      {/* Individual User Profile Drawer */}
      <UserProfileDrawer
        user={selectedUser}
        onClose={() => setSelectedUser(null)}
      />

      {/* Quick Invite Modal */}
      <QuickInviteModal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
      />

    </div>
  );
};
