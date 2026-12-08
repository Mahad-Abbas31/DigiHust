import React from 'react';
import { User } from '../../types';
import { X } from 'lucide-react';
import { StatusText, Tag, getUserStatusDisplay } from '../portal/ui';

interface Props {
  user: User;
  onClose: () => void;
}

export const FreelancerProfileModal: React.FC<Props> = ({ user, onClose }) => {
  const statusDisplay = getUserStatusDisplay(user.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div
        className="relative w-full max-w-lg border p-6 sm:p-8"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
          borderRadius: 'var(--portal-radius-md)',
          boxShadow: 'var(--portal-shadow-menu)',
        }}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 p-1.5 border cursor-pointer"
          style={{
            borderColor: 'var(--portal-border)',
            borderRadius: 'var(--portal-radius-sm)',
            color: 'var(--portal-text-muted)',
          }}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Profile Card Header */}
        <div className="text-center space-y-2 pt-2">
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="w-20 h-20 rounded-full object-cover mx-auto border"
            style={{ borderColor: 'var(--portal-border)' }}
          />
          <div>
            <h2 className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>
              {user.name}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
              {user.title}
            </p>
          </div>
        </div>

        {/* Bio */}
        {user.bio && (
          <p
            className="text-xs text-center mt-4 p-3 border leading-relaxed"
            style={{
              backgroundColor: 'var(--portal-bg)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
              color: 'var(--portal-text-secondary)',
            }}
          >
            &ldquo;{user.bio}&rdquo;
          </p>
        )}

        {/* Metrics Grid */}
        <div className="grid grid-cols-3 gap-3 my-6">
          <div
            className="p-3 border text-center"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
            }}
          >
            <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
              Projects
            </span>
            <p className="font-semibold text-lg mt-0.5" style={{ color: 'var(--portal-text)' }}>
              {user.completedProjectsCount}
            </p>
          </div>

          <div
            className="p-3 border text-center"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
            }}
          >
            <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
              On-Time SLA
            </span>
            <p className="font-semibold text-lg mt-0.5" style={{ color: 'var(--portal-text)' }}>
              {user.onTimeDeliveryPct || 99}%
            </p>
          </div>

          <div
            className="p-3 border text-center"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
            }}
          >
            <span className="text-xs block" style={{ color: 'var(--portal-text-muted)' }}>
              Status
            </span>
            <div className="mt-1.5 flex justify-center">
              <StatusText label={statusDisplay.label} tone={statusDisplay.tone} />
            </div>
          </div>
        </div>

        {/* Skill Tags */}
        <div>
          <h4 className="text-xs font-medium mb-2" style={{ color: 'var(--portal-text-secondary)' }}>
            Specialties
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {user.specialties.map((spec, i) => (
              <Tag key={i}>{spec}</Tag>
            ))}
          </div>
        </div>

        <div
          className="mt-6 pt-4 border-t flex justify-end"
          style={{ borderColor: 'var(--portal-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 border text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-sm)',
              color: 'var(--portal-text)',
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
