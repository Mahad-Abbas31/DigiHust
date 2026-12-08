import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { User, UserRoleTier } from '../../types';
import { PortalLayout } from './ui';
import { BoxesLoader } from '../ui/BoxesLoader';

interface ProtectedRouteProps {
  children: React.ReactNode;
  /** Optional role check. When it fails, the user is redirected (no error screen). */
  allow?: (tier: UserRoleTier, user: User) => boolean;
  /** Where to send logged-in users who fail `allow`. */
  deniedRedirect?: string;
}

/**
 * ProtectedRoute | waits for Supabase Auth session + profile role to load,
 * then enforces authentication and optional role checks without flashing protected UI.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  allow,
  deniedRedirect = '/portal',
}) => {
  const { isAuthenticated, authLoading, currentTier, currentUser } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--bg-page)] px-4">
        <BoxesLoader size={36} showBrandText subtitle="Verifying session" />
      </div>
    );
  }

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/portal/login" state={{ from: location }} replace />;
  }

  if (allow && !allow(currentTier, currentUser)) {
    return <Navigate to={deniedRedirect} replace />;
  }

  return <PortalLayout>{children}</PortalLayout>;
};
