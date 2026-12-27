import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Globe,
  Layers,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  MoreHorizontal,
  Search,
  Settings,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { ThemeSwitch } from '../../ui/ThemeSwitch';
import { PERMISSIONS } from '../../../lib/permissions';
import { compressAvatarFile } from '../../../lib/utils';
import { dbService } from '../../../lib/dbService';
import { UserRoleTier } from '../../../types';
import {
  PRESET_AVATARS,
  SHORT_INFO_MAX,
  PORTFOLIO_URL_MAX,
  PORTFOLIO_URL_ERROR,
  isValidPortfolioUrl,
} from '../PortalNavbar';
import { CloudSyncBanner } from '../CloudSyncBanner';
import { NotificationBell } from './NotificationBell';
import { PortalModal } from './PortalModal';
import { CMS_NAV_GROUPS, parseCmsTab } from '../cmsTabs';
import { CMS_FIELD_STATUS } from '../cmsStatus';
import { resolvePortalPageTitle, isPortalManagementRole } from '../../../lib/portalNavigation';
import { getUnseenReleasedCertificates, subscribeSeenCertificates } from '../../../lib/seenCertificates';
import logoImg from '../../../assets/logo.png';
import './tokens.css';

interface SidebarItem {
  label: string;
  href: string;
  show: boolean;
  icon: LucideIcon;
}

interface SidebarGroup {
  group: string;
  items: SidebarItem[];
}

function getPlainRoleLabel(tier: UserRoleTier): string {
  switch (tier) {
    case 'ceo':
      return 'CEO';
    case 'manager':
      return 'Manager';
    case 'group_leader':
      return 'Group Leader';
    case 'specialist':
      return 'Specialist';
    case 'intern':
      return 'Intern';
    default:
      return 'Member';
  }
}

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'digihust_portal_sidebar_collapsed';
const HAS_CMS_PENDING_DOTS = CMS_NAV_GROUPS.some((cmsGroup) =>
  cmsGroup.items.some((cmsItem) => CMS_FIELD_STATUS[cmsItem.id]?.status === 'NOT_ON_SITE')
);

export const PortalLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    currentUser,
    currentTier,
    users,
    assignments,
    certificates,
    logout,
    changePassword,
    updateUserProfile,
    showToast,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const isOnCmsRoute = location.pathname === '/portal/cms';

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [cmsMenuExpanded, setCmsMenuExpanded] = useState<boolean>(isOnCmsRoute);
  const [sidebarMenuOpen, setSidebarMenuOpen] = useState(false);
  const [seenCertVersion, setSeenCertVersion] = useState(0);

  useEffect(() => subscribeSeenCertificates(() => setSeenCertVersion((v) => v + 1)), []);

  const isExecutiveManager = currentTier === 'ceo' || currentTier === 'manager';
  const hasUnseenCertificates = useMemo(() => {
    if (isExecutiveManager || !currentUser?.id) return false;
    return getUnseenReleasedCertificates(currentUser.id, certificates).length > 0;
  }, [isExecutiveManager, currentUser?.id, certificates, seenCertVersion]);

  const updateSidebarCollapsed = (next: boolean | ((prev: boolean) => boolean)) => {
    setSidebarCollapsed((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(resolved));
        }
      } catch {
        // Ignore storage errors when localStorage is blocked or full
      }
      return resolved;
    });
  };
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Change Password Modal State
  const [changePwdOpen, setChangePwdOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [showChangePwd, setShowChangePwd] = useState(false);
  const [pwdFeedback, setPwdFeedback] = useState<{ success?: boolean; error?: string } | null>(null);

  // Edit Profile Modal State
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profileTitle, setProfileTitle] = useState(currentUser?.title || '');
  const [profileAvatarUrl, setProfileAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone || '');
  const [profileBio, setProfileBio] = useState(currentUser?.bio || '');
  const [profileShortInfo, setProfileShortInfo] = useState(currentUser?.shortInfo || '');
  const [profilePortfolioUrl, setProfilePortfolioUrl] = useState(currentUser?.portfolioUrl || '');
  const [portfolioUrlError, setPortfolioUrlError] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const portfolioInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const accountMenuRef = useRef<HTMLDivElement>(null);
  const sidebarMenuRef = useRef<HTMLDivElement>(null);
  const sidebarMenuBtnRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name || '');
      setProfileTitle(currentUser.title || '');
      setProfileAvatarUrl(currentUser.avatarUrl || '');
      setProfilePhone(currentUser.phone || '');
      setProfileBio(currentUser.bio || '');
      setProfileShortInfo(currentUser.shortInfo || '');
      setProfilePortfolioUrl(currentUser.portfolioUrl || '');
    }
  }, [currentUser]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.classList.add('dh-portal-body');
    return () => {
      document.body.classList.remove('dh-portal-body');
    };
  }, []);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (sidebarMenuRef.current && !sidebarMenuRef.current.contains(target)) {
        setSidebarMenuOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAccountMenuOpen(false);
        setSidebarMenuOpen(false);
        setMobileSidebarOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  useEffect(() => {
    setMobileSidebarOpen(false);
    setSidebarMenuOpen(false);
    setAccountMenuOpen(false);
    setSearchFocused(false);
    setCmsMenuExpanded(location.pathname === '/portal/cms');
  }, [location.pathname, location.search]);

  const activeCmsTab = useMemo(
    () => parseCmsTab(new URLSearchParams(location.search).get('tab')),
    [location.search]
  );

  const sidebarGroups: SidebarGroup[] = useMemo(() => {
    const raw: SidebarGroup[] = [
      {
        group: 'Operations',
        items: [
          {
            label: 'Overview',
            href: '/portal/dashboard',
            show: true,
            icon: LayoutDashboard,
          },
          {
            label: 'Assignments',
            href: '/portal/assignments',
            show: true,
            icon: ClipboardList,
          },
          {
            label: 'Intern tasks',
            href: '/portal/intern-tasks',
            show: PERMISSIONS.canViewInternTasks(currentTier, currentUser),
            icon: ListChecks,
          },
          {
            label: 'Inquiries & Sprints',
            href: '/portal/dashboard?tab=inquiries',
            show: isPortalManagementRole(currentTier, currentUser),
            icon: Layers,
          },
          {
            label: 'Announcements',
            href: '/portal/announcements',
            show: true,
            icon: Megaphone,
          },
        ],
      },
      {
        group: 'People',
        items: [
          {
            label: 'Directory',
            href: '/portal/roster',
            show: currentTier !== 'member',
            icon: Users,
          },
          {
            label: 'Credentials',
            href: '/portal/certificates',
            show: true,
            icon: Award,
          },
        ],
      },
      {
        group: 'Content',
        items: [
          {
            label: 'Site CMS',
            href: '/portal/cms',
            show: PERMISSIONS.canEditWebsiteContent(currentTier, currentUser),
            icon: Globe,
          },
        ],
      },
      {
        group: 'System',
        items: [
          {
            label: 'Settings',
            href: '/portal/migration',
            show: currentTier === 'ceo' || currentTier === 'manager',
            icon: Settings,
          },
        ],
      },
    ];

    return raw
      .map((g) => ({ ...g, items: g.items.filter((item) => item.show) }))
      .filter((g) => g.items.length > 0);
  }, [currentTier, currentUser]);

  const isNavActive = (href: string): boolean => {
    const currentTab = new URLSearchParams(location.search).get('tab');
    if (href.includes('?tab=')) {
      const [hrefPath, hrefQuery] = href.split('?');
      const expectedTab = new URLSearchParams(hrefQuery).get('tab');
      return location.pathname === hrefPath && currentTab === expectedTab;
    }
    if (href === '/portal/dashboard') {
      return (
        (location.pathname === '/portal' || location.pathname === '/portal/dashboard') &&
        !currentTab
      );
    }
    if (href === '/portal/roster') {
      return ['/portal/roster', '/portal/people', '/portal/directory'].includes(location.pathname);
    }
    return location.pathname === href;
  };

  const pageTitle = useMemo(
    () => resolvePortalPageTitle(location.pathname, location.search, currentTier, currentUser),
    [location.pathname, location.search, currentTier, currentUser]
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const navMatches = sidebarGroups
      .flatMap((g) => g.items)
      .filter((item) => item.label.toLowerCase().includes(q))
      .map((item) => ({
        id: `nav-${item.href}`,
        title: item.label,
        subtitle: 'Page',
        href: item.href,
      }));

    const userMatches =
      currentTier !== 'member'
        ? (users || [])
          .filter(
            (u) =>
              u.name?.toLowerCase().includes(q) ||
              u.memberId?.toLowerCase().includes(q) ||
              u.email?.toLowerCase().includes(q)
          )
          .slice(0, 4)
          .map((u) => ({
            id: `usr-${u.id}`,
            title: u.name,
            subtitle: u.memberId || u.title,
            href: '/portal/roster',
          }))
        : [];

    const assignmentMatches = (assignments || [])
      .filter((a) => a?.sanitizedBrief?.title?.toLowerCase().includes(q))
      .slice(0, 3)
      .map((a) => ({
        id: `asgn-${a.id}`,
        title: a.sanitizedBrief.title,
        subtitle: 'Assignment',
        href: '/portal/assignments',
      }));

    return [...navMatches, ...userMatches, ...assignmentMatches].slice(0, 8);
  }, [searchQuery, sidebarGroups, users, assignments, currentTier]);

  if (!currentUser) {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    navigate('/portal/login');
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await changePassword(newPassword);
    setPwdFeedback(res);
    if (res.success) {
      setTimeout(() => {
        setChangePwdOpen(false);
        setNewPassword('');
        setPwdFeedback(null);
      }, 1200);
    }
  };

  const avatarFallbackUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    currentUser.name || 'Member'
  )}&background=1F7A8C&color=fff&size=128`;

  const renderSidebarPanel = (isDrawer: boolean) => {
    const isRail = !isDrawer && sidebarCollapsed;

    return (
      <div className={`dh-portal-panel ${isDrawer ? 'dh-portal-panel--drawer' : ''}`}>
        {!isDrawer && (
          <button
            type="button"
            onClick={() => {
              setSidebarMenuOpen(false);
              updateSidebarCollapsed((prev) => !prev);
            }}
            aria-label={isRail ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-controls="dh-portal-desktop-sidebar"
            aria-expanded={!isRail}
            className="dh-portal-collapse-btn"
          >
            {isRail ? (
              <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            ) : (
              <ChevronLeft size={14} strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        )}

        {/* Brand Header */}
        <div
          className={`dh-portal-sidebar-head ${isRail ? 'dh-portal-sidebar-head--rail' : ''}`}
        >
          <Link
            to="/portal/dashboard"
            onClick={() => {
              if (isDrawer) setMobileSidebarOpen(false);
            }}
            aria-label={isRail ? 'DigiHust Overview' : undefined}
            aria-describedby={isRail ? 'dh-rail-tip-brand' : undefined}
            className={`dh-portal-brand ${isRail ? 'dh-portal-brand--rail dh-portal-rail-target' : ''}`}
          >
            <div className="dh-portal-brand__mark">
              <img src={logoImg} alt="DigiHust" className="w-full h-full object-contain" />
            </div>
            {!isRail && <span className="dh-portal-brand__name">DigiHust</span>}
            {isRail && (
              <span role="tooltip" id="dh-rail-tip-brand" className="dh-portal-rail-tooltip">
                DigiHust
              </span>
            )}
          </Link>

          {isDrawer ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="dh-portal-head-menu-btn"
              aria-label="Close navigation"
            >
              <X size={18} strokeWidth={1.75} aria-hidden="true" />
            </button>
          ) : (
            !isRail && (
              <div
                ref={sidebarMenuRef}
                className="relative"
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && sidebarMenuOpen) {
                    e.stopPropagation();
                    setSidebarMenuOpen(false);
                    sidebarMenuBtnRef.current?.focus();
                  }
                }}
              >
                <button
                  ref={sidebarMenuBtnRef}
                  type="button"
                  onClick={() => setSidebarMenuOpen((prev) => !prev)}
                  aria-label="Sidebar options"
                  aria-haspopup="menu"
                  aria-expanded={sidebarMenuOpen}
                  className="dh-portal-head-menu-btn"
                >
                  <MoreHorizontal size={18} strokeWidth={1.75} aria-hidden="true" />
                </button>

                {sidebarMenuOpen && (
                  <div role="menu" className="dh-portal-head-menu">
                    <button
                      type="button"
                      role="menuitem"
                      className="dh-portal-head-menu__item"
                      onClick={() => {
                        setSidebarMenuOpen(false);
                        updateSidebarCollapsed(true);
                      }}
                    >
                      <span>Collapse sidebar</span>
                    </button>
                    <a
                      href="/"
                      role="menuitem"
                      className="dh-portal-head-menu__item"
                      onClick={() => setSidebarMenuOpen(false)}
                    >
                      <span>Public website</span>
                    </a>
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Grouped Navigation */}
        <nav
          aria-label="Portal Navigation"
          className={`dh-portal-nav ${isRail ? 'dh-portal-nav--rail' : ''}`}
        >
          {sidebarGroups.map((group, groupIdx) => (
            <div key={group.group}>
              {isRail ? (
                <>
                  {groupIdx > 0 && (
                    <div className="dh-portal-section-divider" aria-hidden="true" />
                  )}
                  <span className="sr-only">{group.group}</span>
                </>
              ) : (
                <div className="dh-portal-section-label">{group.group}</div>
              )}
              <ul className="dh-portal-nav-list">
                {group.items.map((item) => {
                  const active = isNavActive(item.href);
                  const ItemIcon = item.icon;
                  const tipId = `dh-rail-tip-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

                  if (item.href === '/portal/cms') {
                    return (
                      <li key={item.href}>
                        <button
                          type="button"
                          aria-expanded={isRail ? false : cmsMenuExpanded}
                          aria-controls={!isRail && cmsMenuExpanded ? 'dh-portal-cms-subnav' : undefined}
                          aria-label={isRail ? item.label : undefined}
                          aria-describedby={isRail ? tipId : undefined}
                          onClick={() => {
                            if (isRail) {
                              updateSidebarCollapsed(false);
                              setCmsMenuExpanded(true);
                              return;
                            }
                            if (!isOnCmsRoute) {
                              setCmsMenuExpanded(true);
                              navigate('/portal/cms');
                            } else {
                              setCmsMenuExpanded((prev) => !prev);
                            }
                          }}
                          className={`dh-portal-nav-item ${
                            isOnCmsRoute ? 'dh-portal-nav-item--active' : ''
                          } ${isRail ? 'dh-portal-nav-item--rail dh-portal-rail-target' : ''}`}
                        >
                          {isRail ? (
                            <span className="dh-portal-nav-item__icon" aria-hidden="true">
                              <ItemIcon size={19} strokeWidth={1.75} />
                              {HAS_CMS_PENDING_DOTS && <span className="dh-portal-nav-item__dot" />}
                            </span>
                          ) : (
                            <span className="dh-portal-nav-item__left">
                              <span className="dh-portal-nav-item__icon" aria-hidden="true">
                                <ItemIcon size={19} strokeWidth={1.75} />
                              </span>
                              <span className="dh-portal-nav-item__label">{item.label}</span>
                            </span>
                          )}

                          {!isRail &&
                            (cmsMenuExpanded ? (
                              <ChevronUp
                                size={16}
                                strokeWidth={1.75}
                                className="shrink-0 opacity-75"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronDown
                                size={16}
                                strokeWidth={1.75}
                                className="shrink-0 opacity-75"
                                aria-hidden="true"
                              />
                            ))}

                          {isRail && (
                            <span role="tooltip" id={tipId} className="dh-portal-rail-tooltip">
                              {item.label}
                            </span>
                          )}
                        </button>

                        {!isRail && cmsMenuExpanded && (
                          <div id="dh-portal-cms-subnav" className="dh-portal-cms-subgroups">
                            {CMS_NAV_GROUPS.map((cmsGroup) => (
                              <ul
                                key={cmsGroup.group}
                                aria-label={cmsGroup.group}
                                className="dh-portal-cms-subgroup"
                              >
                                {cmsGroup.items.map((cmsItem) => {
                                  const subActive = isOnCmsRoute && activeCmsTab === cmsItem.id;
                                  const isNotOnSite =
                                    CMS_FIELD_STATUS[cmsItem.id]?.status === 'NOT_ON_SITE';
                                  return (
                                    <li key={cmsItem.id}>
                                      <Link
                                        to={`/portal/cms?tab=${cmsItem.id}`}
                                        onClick={() => setMobileSidebarOpen(false)}
                                        aria-current={subActive ? 'page' : undefined}
                                        className={`dh-portal-cms-subitem ${
                                          subActive ? 'dh-portal-cms-subitem--active' : ''
                                        }`}
                                      >
                                        <span className="dh-portal-cms-subitem__label">
                                          {cmsItem.label}
                                        </span>
                                        {isNotOnSite && (
                                          <span
                                            className="dh-portal-cms-subitem__dot"
                                            title="Not shown on the site yet"
                                            aria-label="Not shown on the site yet"
                                          />
                                        )}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  }

                  const showCredentialDot =
                    item.href === '/portal/certificates' && hasUnseenCertificates;

                  return (
                    <li key={item.href}>
                      <Link
                        to={item.href}
                        onClick={() => {
                          if (isDrawer) setMobileSidebarOpen(false);
                        }}
                        aria-current={active ? 'page' : undefined}
                        aria-label={isRail ? item.label : undefined}
                        aria-describedby={isRail ? tipId : undefined}
                        className={`dh-portal-nav-item ${
                          active ? 'dh-portal-nav-item--active' : ''
                        } ${isRail ? 'dh-portal-nav-item--rail dh-portal-rail-target' : ''}`}
                      >
                        {isRail ? (
                          <span className="dh-portal-nav-item__icon" aria-hidden="true">
                            <ItemIcon size={19} strokeWidth={1.75} />
                            {showCredentialDot && <span className="dh-portal-nav-item__dot" />}
                          </span>
                        ) : (
                          <span className="dh-portal-nav-item__left">
                            <span className="dh-portal-nav-item__icon" aria-hidden="true">
                              <ItemIcon size={19} strokeWidth={1.75} />
                              {showCredentialDot && <span className="dh-portal-nav-item__dot" />}
                            </span>
                            <span className="dh-portal-nav-item__label">{item.label}</span>
                          </span>
                        )}
                        {isRail && (
                          <span role="tooltip" id={tipId} className="dh-portal-rail-tooltip">
                            {item.label}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Sidebar Footer: Plain identity summary */}
        <div className={`dh-portal-sidebar-foot ${isRail ? 'dh-portal-sidebar-foot--rail' : ''}`}>
          {isRail ? (
            <button
              type="button"
              onClick={() => setEditProfileOpen(true)}
              aria-label={`${currentUser.name} (${getPlainRoleLabel(currentTier)})`}
              aria-describedby="dh-rail-tip-user"
              className="dh-portal-user-rail-btn dh-portal-rail-target"
            >
              <img
                src={currentUser.avatarUrl || avatarFallbackUrl}
                alt=""
                className="dh-portal-user-avatar"
              />
              <span role="tooltip" id="dh-rail-tip-user" className="dh-portal-rail-tooltip">
                {currentUser.name} · {getPlainRoleLabel(currentTier)}
              </span>
            </button>
          ) : (
            <>
              <img
                src={currentUser.avatarUrl || avatarFallbackUrl}
                alt={currentUser.name}
                className="dh-portal-user-avatar"
              />
              <div className="dh-portal-user-meta">
                <div className="dh-portal-user-name">{currentUser.name}</div>
                <div className="dh-portal-user-sub">
                  <span className="truncate">{getPlainRoleLabel(currentTier)}</span>
                  {currentUser.memberId && (
                    <span className="font-mono text-[11px] truncate">{currentUser.memberId}</span>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="dh-portal-shell flex">
      {/* Desktop Floating Panel Sidebar */}
      <aside
        id="dh-portal-desktop-sidebar"
        className={`dh-portal-aside ${sidebarCollapsed ? 'dh-portal-aside--collapsed' : ''}`}
      >
        {renderSidebarPanel(false)}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside
            id="dh-portal-mobile-sidebar"
            role="dialog"
            aria-modal="true"
            aria-label="Portal navigation"
            className="relative z-10 w-64 max-w-[80vw] h-full"
          >
            {renderSidebarPanel(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div
        className={`dh-portal-main flex-1 min-w-0 flex flex-col ${
          sidebarCollapsed ? 'lg:pl-[92px]' : 'lg:pl-[240px]'
        }`}
      >
        {/* Top Bar (Main-Website Frosted Glass Pill Style): Page Title, Global Search, Theme, Language, Public Site & Account Menu */}
        <div className="dh-portal-nav-wrap">
          <header className="dh-portal-nav-bar">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation"
                aria-expanded={mobileSidebarOpen}
                aria-controls="dh-portal-mobile-sidebar"
                className="lg:hidden px-2 h-7 rounded-full flex items-center justify-center hover:bg-[var(--portal-surface-subtle)] cursor-pointer text-xs font-medium"
                style={{ color: 'var(--portal-text)' }}
              >
                Menu
              </button>
              <span
                className="text-xs sm:text-sm font-semibold truncate pl-1"
                style={{ color: 'var(--portal-text)' }}
              >
                {pageTitle}
              </span>

              <span className="hidden sm:block dh-portal-nav-divider" aria-hidden="true" />

              {/* Global Search */}
              <div ref={searchRef} className="relative hidden sm:block w-44 md:w-56">
                <Search
                  className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--portal-text-muted)' }}
                />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Search portal..."
                  aria-label="Search portal"
                  className="w-full pl-8 pr-3 py-1 text-xs rounded-full border focus:outline-none transition-colors"
                  style={{
                    backgroundColor: 'var(--p-input-bg)',
                    borderColor: searchFocused ? 'var(--p-accent)' : 'var(--p-border-strong)',
                    color: 'var(--p-text)',
                  }}
                />

                {searchFocused && searchQuery.trim().length > 0 && (
                  <div
                    className="absolute left-0 right-0 mt-2 border py-1 z-40"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      boxShadow: 'var(--portal-shadow-menu)',
                    }}
                  >
                    {searchResults.length === 0 ? (
                      <div
                        className="px-3 py-2 text-xs"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        No matches found
                      </div>
                    ) : (
                      searchResults.map((res) => (
                        <button
                          key={res.id}
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSearchFocused(false);
                            navigate(res.href);
                          }}
                          className="w-full text-left px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-[var(--portal-surface-subtle)] cursor-pointer"
                        >
                          <span
                            className="text-xs font-medium truncate"
                            style={{ color: 'var(--portal-text)' }}
                          >
                            {res.title}
                          </span>
                          <span
                            className="text-[11px] font-mono shrink-0"
                            style={{ color: 'var(--portal-text-muted)' }}
                          >
                            {res.subtitle}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1">
              {/* Portal Notifications & Theme Switch */}
              <NotificationBell />
              <ThemeSwitch className="!w-8 !h-8" />


              <span className="hidden md:block dh-portal-nav-divider" aria-hidden="true" />

              {/* Quick Link to Public Website */}
              <a
                href="/"
                title="Public Website"
                className="hidden md:inline-flex items-center px-2.5 h-8 rounded-full text-xs font-medium transition-colors hover:bg-[var(--portal-surface-subtle)]"
                style={{ color: 'var(--portal-text-secondary)' }}
              >
                <span>Website</span>
              </a>

              {/* Account Menu */}
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen(!accountMenuOpen)}
                  aria-expanded={accountMenuOpen}
                  className="flex items-center gap-2 pl-1 pr-2 h-8 rounded-full border transition-colors cursor-pointer"
                  style={{
                    backgroundColor: 'var(--portal-surface)',
                    borderColor: accountMenuOpen
                      ? 'var(--portal-border-strong)'
                      : 'var(--portal-border)',
                  }}
                >
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.name}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  <div className="hidden lg:block text-left leading-none max-w-[112px]">
                    <div
                      className="text-[11px] font-medium truncate"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      {currentUser.name}
                    </div>
                    <div
                      className="text-[10px] truncate mt-0.5"
                      style={{ color: 'var(--portal-text-muted)' }}
                    >
                      {getPlainRoleLabel(currentTier)}
                    </div>
                  </div>
                </button>

                {accountMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 border p-2 z-40 space-y-1"
                    style={{
                      backgroundColor: 'var(--portal-surface)',
                      borderColor: 'var(--portal-border)',
                      borderRadius: 'var(--portal-radius-md)',
                      boxShadow: 'var(--portal-shadow-menu)',
                    }}
                  >
                    <div
                      className="px-2.5 py-2 border-b mb-1"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <div
                        className="text-xs font-semibold truncate"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        {currentUser.name}
                      </div>
                      <div
                        className="text-[11px] truncate"
                        style={{ color: 'var(--portal-text-muted)' }}
                      >
                        {getPlainRoleLabel(currentTier)}
                        {currentUser.memberId ? ` · ${currentUser.memberId}` : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileName(currentUser.name);
                        setProfileTitle(currentUser.title);
                        setProfileAvatarUrl(currentUser.avatarUrl || '');
                        setProfilePhone(currentUser.phone || '');
                        setProfileBio(currentUser.bio || '');
                        setProfileShortInfo(currentUser.shortInfo || '');
                        setProfilePortfolioUrl(currentUser.portfolioUrl || '');
                        setPortfolioUrlError(null);
                        setAccountMenuOpen(false);
                        setEditProfileOpen(true);
                      }}
                      className="w-full flex items-center px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--portal-surface-subtle)] rounded cursor-pointer text-left"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      <span>Edit My Profile & Avatar</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setChangePwdOpen(true);
                      }}
                      className="w-full flex items-center px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--portal-surface-subtle)] rounded cursor-pointer text-left"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      <span>Change Password</span>
                    </button>

                    <a
                      href="/"
                      className="w-full flex items-center px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--portal-surface-subtle)] rounded"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      <span>Public Website</span>
                    </a>

                    <div
                      className="pt-1 mt-1 border-t"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center px-2.5 py-1.5 text-xs font-medium hover:bg-[var(--portal-surface-subtle)] rounded cursor-pointer text-left"
                        style={{ color: 'var(--portal-status-danger)' }}
                      >
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>
        </div>

        {/* Isolated Preview Bar (deletable in one step later) */}
        <div className="px-4 lg:px-6 pt-3">
          <div className="max-w-7xl mx-auto">
            <CloudSyncBanner className="mt-2" />
          </div>
        </div>

        {/* Page Content */}
        <div className="flex-1 min-w-0 p-4 lg:p-6">{children}</div>
      </div>

      {/* Change Password Modal */}
      <PortalModal
        open={changePwdOpen}
        onClose={() => setChangePwdOpen(false)}
        labelledBy="change-pwd-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6"
      >
        <h3
          id="change-pwd-modal-title"
          className="font-semibold text-base mb-1"
          style={{ color: 'var(--portal-text)' }}
        >
          Update Account Password
        </h3>
        <p className="text-xs mb-4" style={{ color: 'var(--portal-text-muted)' }}>
          Enter a new secure password (minimum 6 characters) for{' '}
          <span className="font-mono">{currentUser.memberId}</span>.
        </p>

        {pwdFeedback && (
          <div
            className="mb-4 p-3 border text-xs font-medium"
            style={{
              borderRadius: 'var(--portal-radius-sm)',
              borderColor: 'var(--portal-border)',
              color: pwdFeedback.success
                ? 'var(--portal-status-active)'
                : 'var(--portal-status-danger)',
            }}
          >
            <span>
              {pwdFeedback.success ? 'Password successfully updated!' : pwdFeedback.error}
            </span>
          </div>
        )}

        <form onSubmit={handleChangePasswordSubmit} className="space-y-4">
          <div>
            <label
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--portal-text-secondary)' }}
            >
              New Password
            </label>
            <div className="relative">
              <input
                type={showChangePwd ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full border pl-3 pr-9 py-2 text-xs focus:outline-none"
                style={{
                  borderRadius: 'var(--portal-radius-sm)',
                  backgroundColor: 'var(--portal-surface)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              <button
                type="button"
                onClick={() => setShowChangePwd(!showChangePwd)}
                className="absolute right-2.5 top-2 px-1 text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--portal-text-muted)' }}
                aria-label={showChangePwd ? 'Hide password' : 'Show password'}
              >
                {showChangePwd ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setChangePwdOpen(false)}
              className="px-3.5 py-2 border text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text-secondary)',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Save Password
            </button>
          </div>
        </form>
      </PortalModal>

      {/* Edit Profile & Avatar Modal */}
      <PortalModal
        open={editProfileOpen}
        onClose={() => setEditProfileOpen(false)}
        labelledBy="edit-profile-modal-title"
        describedBy="edit-profile-modal-subtitle"
        variant="sheet"
        maxWidthClassName="max-w-[640px]"
        panelClassName="dh-profile-dialog"
      >
        <div className="dh-profile-dialog__head">
          <div>
            <h3 id="edit-profile-modal-title" className="dh-profile-dialog__title">
              Edit Profile & Avatar
            </h3>
            <p id="edit-profile-modal-subtitle" className="dh-profile-dialog__subtitle">
              Update your personal profile information and avatar
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditProfileOpen(false)}
            className="dh-profile-dialog__close"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          id="edit-profile-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (profileSaving) return;
            if (!isValidPortfolioUrl(profilePortfolioUrl)) {
              setPortfolioUrlError(PORTFOLIO_URL_ERROR);
              portfolioInputRef.current?.focus();
              return;
            }
            setProfileSaving(true);
            const result = await updateUserProfile(currentUser.id, {
              name: profileName,
              title: profileTitle,
              avatarUrl: profileAvatarUrl || currentUser.avatarUrl,
              phone: profilePhone,
              bio: profileBio,
              shortInfo: profileShortInfo.trim(),
              portfolioUrl: profilePortfolioUrl.trim(),
            });
            setProfileSaving(false);
            if (!result.success) {
              // Keep the modal open so the member can fix the input and retry
              const err = result.error || '';
              if (err.includes('users_portfolio_url_https_chk')) {
                setPortfolioUrlError(PORTFOLIO_URL_ERROR);
                portfolioInputRef.current?.focus();
                showToast(PORTFOLIO_URL_ERROR, 'error', 'Save Failed');
              } else if (err.includes('users_short_info_len_chk')) {
                showToast(`Short info must be 1–${SHORT_INFO_MAX} characters.`, 'error', 'Save Failed');
              } else {
                showToast(err || 'Your profile could not be saved. Please try again.', 'error', 'Save Failed');
              }
              return;
            }
            setEditProfileOpen(false);
            showToast('Your profile and avatar picture have been updated!', 'success', 'Profile Saved');
          }}
          className="dh-profile-dialog__body"
        >
          <div className="dh-profile-avatar-card">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <img
                src={
                  profileAvatarUrl ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    profileName || currentUser.name
                  )}&background=1F7A8C&color=fff&size=256`
                }
                alt={profileName}
                className="dh-profile-avatar-preview"
              />

              <div className="flex-1 min-w-0 text-center sm:text-left">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      showToast('Uploading photo to cloud...', 'info');
                      const cloudUrl = await dbService.uploadAvatar(currentUser.id, file);
                      if (cloudUrl) {
                        setProfileAvatarUrl(cloudUrl);
                        showToast(
                          'Photo uploaded to cloud! Visible on all devices.',
                          'success'
                        );
                      } else {
                        const optimizedUrl = await compressAvatarFile(file, 320, 0.85);
                        setProfileAvatarUrl(optimizedUrl);
                        showToast('Photo loaded locally.', 'info');
                      }
                    } catch (err) {
                      console.error('Avatar upload error:', err);
                      showToast('Failed to load image. Please try another.', 'error');
                    }
                  }}
                />

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="dh-profile-avatar-text-btn dh-profile-avatar-text-btn--primary"
                  >
                    Change photo
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const initialsUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                        profileName || currentUser.name
                      )}&background=1F7A8C&color=fff&size=256`;
                      setProfileAvatarUrl(initialsUrl);
                      showToast('Reset to clean initials avatar.', 'info');
                    }}
                    className="dh-profile-avatar-text-btn dh-profile-avatar-text-btn--muted"
                  >
                    Remove
                  </button>
                </div>

                <p className="mt-1 text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                  Any image file (PNG, JPG, WebP, or SVG; scaled to 320px if stored locally)
                </p>
              </div>
            </div>

            <div className="grid grid-cols-6 sm:grid-cols-12 gap-2">
              {PRESET_AVATARS.map((avatar, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setProfileAvatarUrl(avatar)}
                  aria-label={`Select preset avatar ${idx + 1}`}
                  className="aspect-square rounded-full overflow-hidden border-2 cursor-pointer transition-colors"
                  style={{
                    borderColor:
                      profileAvatarUrl === avatar
                        ? 'var(--portal-accent)'
                        : 'var(--portal-border)',
                  }}
                >
                  <img
                    src={avatar}
                    alt={`Preset ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            <div>
              <label htmlFor="profile-avatar-url" className="dh-profile-dialog__label">
                <span>Direct Image URL</span>
              </label>
              <input
                id="profile-avatar-url"
                type="url"
                value={profileAvatarUrl}
                onChange={(e) => setProfileAvatarUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="dh-profile-dialog__input font-mono"
              />
            </div>
          </div>

          <div className="dh-profile-dialog__row">
            <div>
              <label htmlFor="profile-full-name" className="dh-profile-dialog__label">
                <span>Full Name</span>
                <span className="dh-profile-dialog__required" aria-hidden="true">*</span>
              </label>
              <input
                id="profile-full-name"
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="dh-profile-dialog__input"
              />
            </div>

            <div>
              <label htmlFor="profile-job-title" className="dh-profile-dialog__label">
                <span>Job Title / Specialty</span>
                <span className="dh-profile-dialog__required" aria-hidden="true">*</span>
              </label>
              <input
                id="profile-job-title"
                type="text"
                required
                value={profileTitle}
                onChange={(e) => setProfileTitle(e.target.value)}
                className="dh-profile-dialog__input"
              />
            </div>
          </div>

          <div className="dh-profile-dialog__row">
            <div>
              <label htmlFor="profile-phone" className="dh-profile-dialog__label">
                <span>Phone / WhatsApp Contact</span>
              </label>
              <input
                id="profile-phone"
                type="text"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="+1 (555) 000-0000"
                className="dh-profile-dialog__input"
              />
            </div>

            <div>
              <label htmlFor="profile-portfolio-url" className="dh-profile-dialog__label">
                <span>Portfolio Link</span>
              </label>
              <input
                id="profile-portfolio-url"
                ref={portfolioInputRef}
                type="text"
                inputMode="url"
                autoComplete="url"
                maxLength={PORTFOLIO_URL_MAX}
                value={profilePortfolioUrl}
                onChange={(e) => {
                  setProfilePortfolioUrl(e.target.value);
                  if (portfolioUrlError && isValidPortfolioUrl(e.target.value)) {
                    setPortfolioUrlError(null);
                  }
                }}
                onBlur={() =>
                  setPortfolioUrlError(
                    isValidPortfolioUrl(profilePortfolioUrl)
                      ? null
                      : PORTFOLIO_URL_ERROR
                  )
                }
                placeholder="https://your-portfolio.com (optional)"
                aria-invalid={!!portfolioUrlError}
                aria-describedby={portfolioUrlError ? 'profile-portfolio-url-error' : undefined}
                className={`dh-profile-dialog__input font-mono ${
                  portfolioUrlError ? 'dh-profile-dialog__input--error' : ''
                }`}
              />
              {portfolioUrlError && (
                <p id="profile-portfolio-url-error" role="alert" className="dh-profile-dialog__error">
                  {portfolioUrlError}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="profile-short-info" className="dh-profile-dialog__label">
              <span>Short Info</span>
            </label>
            <input
              id="profile-short-info"
              type="text"
              maxLength={SHORT_INFO_MAX}
              value={profileShortInfo}
              onChange={(e) => setProfileShortInfo(e.target.value.slice(0, SHORT_INFO_MAX))}
              placeholder="e.g. Full-stack developer · React, Node · 3 years experience"
              aria-describedby="profile-short-info-help"
              className="dh-profile-dialog__input"
            />
            <div id="profile-short-info-help" className="dh-profile-dialog__meta">
              <span>Shown on your team card on the About page</span>
              <span className="tabular-nums shrink-0" aria-live="polite">
                {profileShortInfo.length}/{SHORT_INFO_MAX}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="profile-bio" className="dh-profile-dialog__label">
              <span>Professional Bio</span>
            </label>
            <textarea
              id="profile-bio"
              rows={4}
              value={profileBio}
              onChange={(e) => setProfileBio(e.target.value)}
              placeholder="Brief overview of your experience, domain expertise, and role responsibilities..."
              className="dh-profile-dialog__textarea"
            />
          </div>
        </form>

        <div className="dh-profile-dialog__foot">
          <button
            type="button"
            onClick={() => setEditProfileOpen(false)}
            className="dh-profile-dialog__btn dh-profile-dialog__btn--secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-profile-form"
            disabled={profileSaving}
            aria-busy={profileSaving}
            className="dh-profile-dialog__btn dh-profile-dialog__btn--primary"
          >
            {profileSaving ? 'Saving…' : 'Save Profile'}
          </button>
        </div>
      </PortalModal>
    </div>
  );
};
