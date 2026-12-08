import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  Clock,
  FileText,
  Layers,
  Repeat,
  ShieldCheck,
  TrendingDown,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import './ModelAdvantageSection.css';

type ComparisonMode = 'freelancers' | 'digihust';

interface ComparisonPoint {
  icon: LucideIcon;
  titleKey: string;
  descKey: string;
}

interface StageRoleNode {
  id: string;
  labelKey: string;
  digihustX: number;
  digihustY: number;
  digihustRotate: number;
  freelancerX: number;
  freelancerY: number;
  freelancerRotate: number;
}

const PAINS: ComparisonPoint[] = [
  {
    icon: FileText,
    titleKey: 'model_v2_pain_1_title',
    descKey: 'model_v2_pain_1_desc',
  },
  {
    icon: Clock,
    titleKey: 'model_v2_pain_2_title',
    descKey: 'model_v2_pain_2_desc',
  },
  {
    icon: Repeat,
    titleKey: 'model_v2_pain_3_title',
    descKey: 'model_v2_pain_3_desc',
  },
  {
    icon: TrendingDown,
    titleKey: 'model_v2_pain_4_title',
    descKey: 'model_v2_pain_4_desc',
  },
];

const BENEFITS: ComparisonPoint[] = [
  {
    icon: Users,
    titleKey: 'model_v2_benefit_1_title',
    descKey: 'model_v2_benefit_1_desc',
  },
  {
    icon: Layers,
    titleKey: 'model_v2_benefit_2_title',
    descKey: 'model_v2_benefit_2_desc',
  },
  {
    icon: ShieldCheck,
    titleKey: 'model_v2_benefit_3_title',
    descKey: 'model_v2_benefit_3_desc',
  },
  {
    icon: Award,
    titleKey: 'model_v2_benefit_4_title',
    descKey: 'model_v2_benefit_4_desc',
  },
];

const STAGE_ROLES: StageRoleNode[] = [
  {
    id: 'designer',
    labelKey: 'model_v2_role_designer',
    digihustX: -115,
    digihustY: -82,
    digihustRotate: 0,
    freelancerX: -118,
    freelancerY: -90,
    freelancerRotate: -7,
  },
  {
    id: 'developer',
    labelKey: 'model_v2_role_developer',
    digihustX: 115,
    digihustY: -82,
    digihustRotate: 0,
    freelancerX: 120,
    freelancerY: -66,
    freelancerRotate: 8,
  },
  {
    id: 'copywriter',
    labelKey: 'model_v2_role_copywriter',
    digihustX: -124,
    digihustY: 56,
    digihustRotate: 0,
    freelancerX: -110,
    freelancerY: 74,
    freelancerRotate: 6,
  },
  {
    id: 'seo',
    labelKey: 'model_v2_role_seo',
    digihustX: 0,
    digihustY: 92,
    digihustRotate: 0,
    freelancerX: -12,
    freelancerY: 102,
    freelancerRotate: -5,
  },
  {
    id: 'qa',
    labelKey: 'model_v2_role_qa',
    digihustX: 124,
    digihustY: 56,
    digihustRotate: 0,
    freelancerX: 116,
    freelancerY: 40,
    freelancerRotate: -9,
  },
];

const SYNCED_CONNECTOR_PATHS = [
  'M210 140 L90 55',
  'M210 140 L330 55',
  'M210 140 L72 195',
  'M210 140 L210 232',
  'M210 140 L348 195',
];

export function ModelAdvantageSection() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement | null>(null);
  const [mode, setMode] = useState<ComparisonMode>('digihust');
  const [isInView, setIsInView] = useState<boolean>(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  // Pause non-essential SVG/pulse animations when section is off-screen or browser tab is hidden
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mediaQuery.matches);

    const handleMotionChange = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mediaQuery.addEventListener('change', handleMotionChange);

    const handleVisibilityChange = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const node = sectionRef.current;
    let observer: IntersectionObserver | null = null;
    if (node && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setIsTabHidden(document.hidden);
            setIsInView(entry.isIntersecting);
          }
        },
        { threshold: 0.1 }
      );
      observer.observe(node);
    } else {
      setIsInView(true);
    }

    return () => {
      mediaQuery.removeEventListener('change', handleMotionChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (observer) observer.disconnect();
    };
  }, []);

  const isDigi = mode === 'digihust';
  const shouldAnimate = isInView && !isTabHidden && !prefersReducedMotion;
  const activePoints = isDigi ? BENEFITS : PAINS;

  const handleToggleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      setMode((prev) => (prev === 'digihust' ? 'freelancers' : 'digihust'));
    }
  };

  return (
    <section
      id="why-digihust"
      ref={sectionRef}
      className={`dh-model-v2 ${shouldAnimate ? 'dh-model-v2--in-view' : ''}`}
      aria-labelledby="dh-model-v2-heading"
    >
      <div className="dh-model-v2__container">
        {/* ── SHARED HEADER & INTERACTIVE SEGMENTED PILL SWITCH ── */}
        <div className="dh-model-v2__header">
          <h2 id="dh-model-v2-heading" className="dh-model-v2__heading">
            {t('model_v2_heading_a')}
            <br />
            <span className="dh-model-v2__heading-accent">{t('model_v2_heading_b')}</span>
          </h2>
          <p className="dh-model-v2__subtext">{t('model_v2_subtext')}</p>

          <div
            className="dh-model-v2__toggle"
            role="tablist"
            aria-label={`${t('model_v2_left_title')} / ${t('model_v2_right_title')}`}
            onKeyDown={handleToggleKeyDown}
          >
            <span
              className={`dh-model-v2__toggle-slider ${
                isDigi
                  ? 'dh-model-v2__toggle-slider--digihust'
                  : 'dh-model-v2__toggle-slider--freelancers'
              }`}
              aria-hidden="true"
            />
            <button
              type="button"
              role="tab"
              id="dh-model-tab-freelancers"
              aria-selected={!isDigi}
              aria-controls="dh-model-bento-panel"
              tabIndex={!isDigi ? 0 : -1}
              onClick={() => setMode('freelancers')}
              className={`dh-model-v2__toggle-btn ${
                !isDigi ? 'dh-model-v2__toggle-btn--active' : ''
              }`}
            >
              {t('model_v2_left_title')}
            </button>
            <button
              type="button"
              role="tab"
              id="dh-model-tab-digihust"
              aria-selected={isDigi}
              aria-controls="dh-model-bento-panel"
              tabIndex={isDigi ? 0 : -1}
              onClick={() => setMode('digihust')}
              className={`dh-model-v2__toggle-btn ${
                isDigi ? 'dh-model-v2__toggle-btn--active' : ''
              }`}
            >
              {t('model_v2_right_title')}
            </button>
          </div>
        </div>

        {/* ── SINGLE WIDE BENTO SHOWCASE CARD ── */}
        <div
          id="dh-model-bento-panel"
          role="tabpanel"
          aria-labelledby={isDigi ? 'dh-model-tab-digihust' : 'dh-model-tab-freelancers'}
          className={`dh-model-v2__bento ${
            isDigi ? 'dh-model-v2__bento--digihust' : 'dh-model-v2__bento--freelancers'
          }`}
        >
          {/* Ambient radial glow (pure CSS gradient, no blur filter) */}
          <div className="dh-model-v2__bento-glow" aria-hidden="true" />

          <div className="dh-model-v2__bento-grid">
            {/* LEFT HALF: Interactive Visual Stage */}
            <div className="dh-model-v2__stage-wrap">
              <div className="dh-model-v2__stage-meta">
                <span
                  className={`dh-model-v2__stage-badge ${
                    isDigi
                      ? 'dh-model-v2__stage-badge--digihust'
                      : 'dh-model-v2__stage-badge--freelancers'
                  }`}
                >
                  <span className="dh-model-v2__stage-badge-dot" aria-hidden="true" />
                  <span>
                    {isDigi
                      ? t('model_v2_stage_badge_digihust')
                      : t('model_v2_stage_badge_freelancers')}
                  </span>
                </span>
                <span className="dh-model-v2__stage-status">
                  {isDigi
                    ? t('model_v2_stage_status_digihust')
                    : t('model_v2_stage_status_freelancers')}
                </span>
              </div>

              <div className="dh-model-v2__diagram" aria-hidden="true">
                {/* SVG Connector Lines: DigiHust Synced Mode */}
                <svg
                  className={`dh-model-v2__svg dh-model-v2__svg--synced ${
                    isDigi ? 'dh-model-v2__svg--visible' : ''
                  }`}
                  viewBox="0 0 420 280"
                  fill="none"
                >
                  {SYNCED_CONNECTOR_PATHS.map((d, index) => (
                    <React.Fragment key={d}>
                      <path d={d} className="dh-model-v2__svg-base" />
                      <path
                        d={d}
                        className="dh-model-v2__svg-flow"
                        style={{ animationDelay: `${index * 0.2}s` }}
                      />
                    </React.Fragment>
                  ))}
                </svg>

                {/* SVG Connector Lines: Freelancer Chaos Mode */}
                <svg
                  className={`dh-model-v2__svg dh-model-v2__svg--chaos ${
                    !isDigi ? 'dh-model-v2__svg--visible' : ''
                  }`}
                  viewBox="0 0 420 280"
                  fill="none"
                >
                  <path
                    d="M85 45 C160 95, 250 35, 345 75"
                    className="dh-model-v2__svg-chaos-primary"
                  />
                  <path
                    d="M75 215 C160 155, 240 230, 330 180"
                    className="dh-model-v2__svg-chaos-secondary"
                  />
                </svg>

                {/* Central Hub Node (Visible in DigiHust mode) */}
                <div
                  className={`dh-model-v2__hub ${
                    isDigi ? 'dh-model-v2__hub--visible' : ''
                  }`}
                >
                  <span className="dh-model-v2__hub-pulse-wrap">
                    <span className="dh-model-v2__dot-ping" />
                    <span className="dh-model-v2__dot-core" />
                  </span>
                  <span className="dh-model-v2__hub-label">{t('model_v2_hub_lead')}</span>
                </div>

                {/* Friction Floating Badges (Visible in Freelancers mode) */}
                <div
                  className={`dh-model-v2__friction-layer ${
                    !isDigi ? 'dh-model-v2__friction-layer--visible' : ''
                  }`}
                >
                  <span className="dh-model-v2__friction-pill dh-model-v2__friction-pill--center">
                    {t('model_v2_friction_contracts')}
                  </span>
                  <span className="dh-model-v2__friction-pill dh-model-v2__friction-pill--top">
                    {t('model_v2_friction_schedule')}
                  </span>
                  <span className="dh-model-v2__friction-pill dh-model-v2__friction-pill--bottom">
                    {t('model_v2_friction_handoff')}
                  </span>
                </div>

                {/* 5 Animated Role Nodes */}
                {STAGE_ROLES.map((role) => {
                  const tx = isDigi ? role.digihustX : role.freelancerX;
                  const ty = isDigi ? role.digihustY : role.freelancerY;
                  const rot = isDigi ? role.digihustRotate : role.freelancerRotate;

                  return (
                    <div
                      key={role.id}
                      className={`dh-model-v2__role-node ${
                        isDigi
                          ? 'dh-model-v2__role-node--digihust'
                          : 'dh-model-v2__role-node--freelancers'
                      }`}
                      style={
                        {
                          '--dh-mv2-tx': `${tx}px`,
                          '--dh-mv2-ty': `${ty}px`,
                          '--dh-mv2-rot': `${rot}deg`,
                        } as React.CSSProperties
                      }
                    >
                      <span className="dh-model-v2__role-dot" />
                      <span>{t(role.labelKey)}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT HALF: Single-Column Value Points */}
            <div className="dh-model-v2__points-wrap">
              <div key={mode} className="dh-model-v2__points-list">
                {activePoints.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.titleKey} className="dh-model-v2__point-row">
                      <div
                        className={`dh-model-v2__point-icon-box ${
                          isDigi
                            ? 'dh-model-v2__point-icon-box--digihust'
                            : 'dh-model-v2__point-icon-box--freelancers'
                        }`}
                      >
                        <Icon className="dh-model-v2__point-icon" aria-hidden={true} />
                      </div>
                      <div className="dh-model-v2__point-copy">
                        <h3 className="dh-model-v2__point-title">{t(item.titleKey)}</h3>
                        <p className="dh-model-v2__point-desc">{t(item.descKey)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* INTEGRATED BOTTOM BAR */}
          <div className="dh-model-v2__bento-footer">
            <div className="dh-model-v2__sla-note">
              <ShieldCheck className="dh-model-v2__sla-icon" aria-hidden="true" />
              <p className="dh-model-v2__sla-text">{t('model_v2_strip_text')}</p>
            </div>

            <Link to="/how-it-works" className="dh-model-v2__cta">
              <span>{t('model_v2_strip_cta')}</span>
              <ArrowRight className="dh-model-v2__cta-icon" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
