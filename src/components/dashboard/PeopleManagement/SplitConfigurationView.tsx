import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '../../../context/AppContext';
import { User } from '../../../types';

interface SplitConfigurationViewProps {
  onSelectUser: (user: User) => void;
}

export const SplitConfigurationView: React.FC<SplitConfigurationViewProps> = ({ onSelectUser }) => {
  const { settings, users, updateGlobalSettings, setUserSplitOverride, showToast } = useApp();

  const [mgmtPct, setMgmtPct] = useState(settings.defaultManagementSplitPct ?? settings.defaultManagementPct ?? 30);
  const [ldrPct, setLdrPct] = useState(settings.defaultLeaderSplitPct ?? settings.defaultLeaderPct ?? 20);
  const [flPct, setFlPct] = useState(settings.defaultFreelancerSplitPct ?? settings.defaultFreelancerPct ?? 50);
  const [lgPct, setLgPct] = useState(settings.defaultLeadGenPct ?? 10);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const usersWithOverrides = users.filter((u) => u.splitOverride !== undefined);

  const handleSaveGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    if (Math.abs(mgmtPct + ldrPct + flPct - 100) > 0.1) {
      alert('Global default Management, Leader, and Freelancer splits must sum to 100%.');
      return;
    }

    updateGlobalSettings({
      ...settings,
      defaultManagementSplitPct: mgmtPct,
      defaultLeaderSplitPct: ldrPct,
      defaultFreelancerSplitPct: flPct,
      defaultManagementPct: mgmtPct,
      defaultLeaderPct: ldrPct,
      defaultFreelancerPct: flPct,
      defaultLeadGenPct: lgPct,
    });

    setSavedSuccess(true);
    showToast('Company revenue split configuration updated and saved!', 'success', 'Settings Saved');
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const removeOverride = (userId: string) => {
    setUserSplitOverride(userId, undefined);
  };

  return (
    <div className="space-y-8">
      {/* Educational Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[var(--bg-surface)] to-[var(--bg-subtle)] border border-[var(--border-subtle)] space-y-3 shadow-md">
        <div className="text-xs font-bold text-[var(--brand-teal)] uppercase tracking-wider">
          How DigiHust Revenue Splits Work
        </div>
        <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[var(--text-heading)]">
          Fair, Transparent Revenue Distribution
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-body)] leading-relaxed max-w-4xl">
          When DigiHust delivers a client project, the revenue is split automatically among the three pillars of delivery: 
          <strong> Management</strong> (infrastructure, platform, customer acquisition), 
          <strong> Squad Leader</strong> (project management, architecture & QA review), and 
          <strong> Specialists</strong> (developers, designers, marketers doing the execution).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Global Default Split Settings Form */}
        <form onSubmit={handleSaveGlobal} className="p-6 sm:p-8 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5 shadow-xl">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <h3 className="font-display font-bold text-lg text-[var(--text-heading)]">
              Company-Wide Baseline Policy
            </h3>
            <span className="text-[10px] text-[var(--text-muted)] uppercase font-bold">Standard Baseline</span>
          </div>

          {/* Live Simulator Pill */}
          <div className="p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-2">
            <span className="text-[10px] uppercase font-mono font-bold text-[var(--brand-teal)] block">
              💡 Live Simulation on a $1,000 Project:
            </span>
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-[10px] text-[var(--text-muted)] block">Management ({mgmtPct}%)</span>
                <strong className="text-[var(--text-heading)] font-mono text-sm">${Math.round(1000 * (mgmtPct / 100))}</strong>
              </div>
              <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-[10px] text-[var(--text-muted)] block">Squad Lead ({ldrPct}%)</span>
                <strong className="text-[var(--p-accent-text)] font-mono text-sm">${Math.round(1000 * (ldrPct / 100))}</strong>
              </div>
              <div className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-[10px] text-[var(--text-muted)] block">Specialists ({flPct}%)</span>
                <strong className="text-[var(--p-status-active)] font-mono text-sm">${Math.round(1000 * (flPct / 100))}</strong>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs font-semibold text-[var(--text-body)] mb-1">
                <span>Default Management Cut %</span>
                <span className="text-[var(--text-heading)] font-bold">{mgmtPct}%</span>
              </div>
              <input
                type="range"
                min="10"
                max="30"
                step="1"
                value={mgmtPct}
                onChange={(e) => setMgmtPct(parseFloat(e.target.value))}
                className="w-full accent-[var(--brand-teal)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[var(--text-body)] mb-1">
                <span>Default Group Leader Cut %</span>
                <span className="text-[var(--p-accent-text)] font-bold">{ldrPct}%</span>
              </div>
              <input
                type="range"
                min="15"
                max="35"
                step="1"
                value={ldrPct}
                onChange={(e) => setLdrPct(parseFloat(e.target.value))}
                className="w-full accent-[var(--portal-accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-[var(--text-body)] mb-1">
                <span>Default Specialist Freelancer Pool %</span>
                <span className="text-[var(--p-status-active)] font-bold">{flPct}%</span>
              </div>
              <input
                type="range"
                min="40"
                max="75"
                step="1"
                value={flPct}
                onChange={(e) => setFlPct(parseFloat(e.target.value))}
                className="w-full accent-[var(--p-status-active)]"
              />
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)]/60">
              <div className="flex justify-between text-xs font-semibold text-[var(--text-body)] mb-1">
                <span>Independent Lead Gen Commission %</span>
                <span className="text-[var(--p-status-locked)] font-bold">{lgPct}%</span>
              </div>
              <input
                type="range"
                min="5"
                max="25"
                step="1"
                value={lgPct}
                onChange={(e) => setLgPct(parseFloat(e.target.value))}
                className="w-full accent-[var(--p-status-locked)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <div className="text-xs">
              <span className="text-[var(--text-muted)]">Total Core Split: </span>
              <strong className={mgmtPct + ldrPct + flPct === 100 ? 'text-[var(--p-status-active)] font-extrabold' : 'text-[var(--p-status-danger)] font-extrabold'}>
                {mgmtPct + ldrPct + flPct}%
              </strong>
            </div>

            <div className="flex items-center space-x-2">
              {savedSuccess && (
                <span className="text-xs text-[var(--p-status-active)] font-bold">
                  Saved
                </span>
              )}
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white font-bold text-xs shadow-md transition-colors"
              >
                Save Global Defaults
              </button>
            </div>
          </div>
        </form>

        {/* Individual Split Overrides List */}
        <div className="p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-display font-bold text-lg text-[var(--text-heading)]">
                Custom Per-Person Overrides
              </h3>
              <span className="text-[10px] text-[var(--text-muted)] uppercase font-bold">
                {usersWithOverrides.length} Configured
              </span>
            </div>

            <p className="text-xs text-[var(--text-body)] leading-relaxed my-3">
              Specialists or senior leads who have contractually negotiated compensation splits that differ from the global baseline.
            </p>

            <div className="space-y-3 mt-4">
              {usersWithOverrides.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-muted)] text-xs">
                  No individual split overrides configured. All talent uses the global baseline.
                </div>
              ) : (
                usersWithOverrides.map((u) => (
                  <div
                    key={u.id}
                    className="p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center space-x-3">
                      <img
                        src={u.avatarUrl}
                        alt={u.name}
                        className="w-10 h-10 rounded-xl object-cover"
                      />
                      <div>
                        <h4 className="font-bold text-xs text-[var(--text-heading)]">{u.name}</h4>
                        <p className="text-[10px] text-[var(--text-muted)]">{u.title}</p>
                        <p className="text-[10px] text-[var(--text-heading)] font-semibold mt-0.5">
                          Override: {u.splitOverride?.managementPct || mgmtPct}% Mgmt / {u.splitOverride?.leaderPct || ldrPct}% Leader / {u.splitOverride?.freelancerPct || flPct}% Talent
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => onSelectUser(u)}
                        className="px-3 py-1.5 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-subtle)] text-[11px] font-bold text-[var(--text-heading)] border border-[var(--border-subtle)]"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => removeOverride(u.id)}
                        className="px-2.5 py-1.5 rounded-lg hover:bg-[var(--p-danger-soft)] text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--p-status-danger)] cursor-pointer"
                        title="Reset to Global Default"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--p-warning-soft)] border border-[var(--p-warning-border)] text-xs text-[var(--p-status-locked)]">
            Per-person overrides apply when assigning this talent to new project scopes in the Kanban board.
          </div>
        </div>

      </div>
    </div>
  );
};
