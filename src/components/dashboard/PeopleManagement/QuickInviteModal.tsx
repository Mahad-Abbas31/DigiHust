import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { GroupId, UserRole, UserStatus } from '../../../types';
import { validateMemberEmail } from '../../../lib/memberEmail';

interface QuickInviteModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickInviteModal: React.FC<QuickInviteModalProps> = ({ isOpen, onClose }) => {
  const { groups, quickInviteUser, showToast } = useApp();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<UserRole>('freelancer');
  const [groupId, setGroupId] = useState<GroupId>('tech');
  const [specialtiesStr, setSpecialtiesStr] = useState('');
  const [hourlyRate, setHourlyRate] = useState<number>(30);
  const [status, setStatus] = useState<UserStatus>('active');
  const [hasSplitOverride, setHasSplitOverride] = useState(false);
  const [mgmtSplit, setMgmtSplit] = useState(15);
  const [ldrSplit, setLdrSplit] = useState(25);
  const [flSplit, setFlSplit] = useState(60);
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError('');

    if (!name.trim() || !title.trim()) {
      const msg = 'Please fill out all required fields (Name, Work Email, Job Title).';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    const emailCheck = validateMemberEmail(email);
    if (!emailCheck.valid) {
      const msg = emailCheck.error || 'Please enter a valid work email address.';
      setFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    const specialties = specialtiesStr
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const mappedTier = (role === 'management' ? 'manager' : (role === 'group_leader' ? 'group_leader' : (role === 'intern' ? 'intern' : 'member')));

    setIsSubmitting(true);
    try {
      const res = await quickInviteUser({
        name: name.trim(),
        email: emailCheck.email,
        phone,
        title: title.trim(),
        role,
        roleTier: mappedTier,
        groupId,
        specialties: specialties.length > 0 ? specialties : ['Full-Stack Engineering'],
        hourlyRate,
        status,
        avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(name.trim())}&background=1F7A8C&color=fff`,
        splitOverride: hasSplitOverride
          ? { managementPct: mgmtSplit, leaderPct: ldrSplit, freelancerPct: flSplit }
          : undefined,
      });

      if (!res.success) {
        const err = res.error || 'Failed to invite member.';
        setFormError(err);
        showToast(err, 'error', 'Invite Failed');
        return;
      }

      setName('');
      setEmail('');
      setPhone('');
      setTitle('');
      setSpecialtiesStr('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl shadow-2xl overflow-hidden my-8"
        >
          {/* Header */}
          <div className="p-6 border-b border-[var(--border-subtle)] bg-[var(--bg-page)] flex items-center justify-between">
            <div>
              <h3 className="font-display font-extrabold text-lg text-[var(--text-heading)]">
                Direct Talent Onboarding
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Add verified domain specialists directly to the DigiHust roster
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Zaid Haroon"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Work Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. zaid.dev@digihust.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Phone / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+92 300 0000000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Professional Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Senior AI Automation Engineer"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Role
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                >
                  <option value="freelancer">Freelancer / Specialist</option>
                  <option value="intern">Intern Specialist</option>
                  <option value="group_leader">Group Leader</option>
                  <option value="management">Management Core</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Assigned Squad
                </label>
                <select
                  value={groupId}
                  onChange={(e) => setGroupId(e.target.value as GroupId)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                  Initial Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as UserStatus)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
                >
                  <option value="pending_onboarding">Pending Onboarding</option>
                  <option value="active">Active & Available</option>
                  <option value="on_leave">On Leave</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--text-body)] uppercase tracking-wider mb-1.5">
                Skills & Specialties (comma separated)
              </label>
              <input
                type="text"
                value={specialtiesStr}
                onChange={(e) => setSpecialtiesStr(e.target.value)}
                placeholder="e.g. Next.js, Python, n8n, Tailwind, PostgreSQL"
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] text-xs focus:outline-none focus:border-[var(--brand-teal)]"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-[var(--text-body)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-lg shadow-md transition-all disabled:opacity-50"
              >
                {isSubmitting ? 'Sending Invite...' : 'Send Invite & Add to Roster'}
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
