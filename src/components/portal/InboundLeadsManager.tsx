import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Inbox, Search, MessageSquare, Mail,
  CheckCircle2, AlertCircle, Trash2, ExternalLink, Paperclip,
  ChevronDown, ChevronUp, Copy, Check,
  Briefcase, RefreshCw, X, Phone, Zap, Send, Key, MoreHorizontal
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Lead, GroupId, PipelineStage } from '../../types';
import { notificationService } from '../../lib/notificationService';
import { dbService } from '../../lib/dbService';
import { safeUrl } from '../../lib/safeUrl';
import { formatPipelineCurrency, formatLeadBudget } from '../../lib/inquiryFormatters';
import { PortalModal } from './ui';

export const InboundLeadsManager: React.FC = () => {
  const { 
    leads, 
    groups, 
    users, 
    currentUser, 
    updateLeadStatus, 
    deleteLead, 
    reviewLeadToProject, 
    showToast
  } = useApp();

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSquad, setFilterSquad] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'highest_budget'>('newest');
  const [expandedLeadId, setExpandedLeadId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Phone Prompt Modal for leads without an existing phone number
  const [phonePromptLead, setPhonePromptLead] = useState<Lead | null>(null);
  const [manualPhoneInput, setManualPhoneInput] = useState<string>('');

  // Email action & overflow dropdown state
  const [activeEmailDropdownLeadId, setActiveEmailDropdownLeadId] = useState<string | null>(null);
  const [overflowLeadId, setOverflowLeadId] = useState<string | null>(null);
  const [expandedLongScopeIds, setExpandedLongScopeIds] = useState<Set<string>>(() => new Set());
  const menusContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeEmailDropdownLeadId && !overflowLeadId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveEmailDropdownLeadId(null);
        setOverflowLeadId(null);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('[data-lead-menu-root="true"]')) {
        setActiveEmailDropdownLeadId(null);
        setOverflowLeadId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [activeEmailDropdownLeadId, overflowLeadId]);

  // WhatsApp Gateway Configuration & Live Tester state
  const [showGatewayConfig, setShowGatewayConfig] = useState<boolean>(false);

  // SEC-012: gateway keys are server env only; clear copies older versions left on this device
  useEffect(() => {
    try {
      localStorage.removeItem('dgh_callmebot_api_key');
      localStorage.removeItem('dgh_whatsapp_webhook');
    } catch {}
  }, []);
  const [testStatus, setTestStatus] = useState<{ loading: boolean; message?: string; success?: boolean } | null>(null);

  // Conversion Modal State
  const [convertingLead, setConvertingLead] = useState<Lead | null>(null);
  const [targetSquad, setTargetSquad] = useState<GroupId>('tech');
  const [assignedLeaderId, setAssignedLeaderId] = useState<string>('');
  const [totalBudget, setTotalBudget] = useState<number>(3000);
  const [externalCosts, setExternalCosts] = useState<number>(0);
  const [splitMgmt, setSplitMgmt] = useState<number>(20);
  const [splitLeader, setSplitLeader] = useState<number>(10);
  const [splitFreelancer, setSplitFreelancer] = useState<number>(70);
  const [isConverting, setIsConverting] = useState<boolean>(false);

  // Delete Confirmation State
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Helper to normalize status
  const getNormalizedStatus = (status: string): 'new_lead' | 'under_review' | 'assigned' | 'completed' => {
    if (status === 'new_lead' || status === 'new' || status === 'lead') return 'new_lead';
    if (status === 'under_review' || status === 'review') return 'under_review';
    if (status === 'assigned' || status === 'in_progress') return 'assigned';
    if (status === 'completed' || status === 'paid') return 'completed';
    return 'new_lead';
  };

  // KPI Calculations
  const stats = useMemo(() => {
    const total = leads.length;
    const newCount = leads.filter(l => getNormalizedStatus(l.status) === 'new_lead').length;
    const reviewCount = leads.filter(l => getNormalizedStatus(l.status) === 'under_review').length;
    const assignedCount = leads.filter(l => getNormalizedStatus(l.status) === 'assigned').length;
    const completedCount = leads.filter(l => getNormalizedStatus(l.status) === 'completed').length;
    const totalEstimatedValue = leads.reduce((acc, l) => acc + (l.budgetEstimate || 0), 0);

    return { total, newCount, reviewCount, assignedCount, completedCount, totalEstimatedValue };
  }, [leads]);

  // Filter & Search Logic
  const filteredLeads = useMemo(() => {
    return leads.filter((lead) => {
      const normStatus = getNormalizedStatus(lead.status);

      // Status Filter
      if (filterStatus !== 'all' && normStatus !== filterStatus) {
        return false;
      }

      // Squad Filter
      const leadSquad = lead.suggestedGroupId || lead.groupId || lead.targetGroupId;
      if (filterSquad !== 'all' && leadSquad !== filterSquad) {
        return false;
      }

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const clientName = (lead.clientName || '').toLowerCase();
        const clientEmail = (lead.clientEmail || lead.email || '').toLowerCase();
        const company = (lead.clientCompany || lead.companyName || '').toLowerCase();
        const brief = (lead.brief || lead.scopeDescription || '').toLowerCase();
        const title = (lead.title || '').toLowerCase();
        if (!clientName.includes(q) && !clientEmail.includes(q) && !company.includes(q) && !brief.includes(q) && !title.includes(q)) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'newest') {
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      }
      if (sortBy === 'highest_budget') {
        return (b.budgetEstimate || 0) - (a.budgetEstimate || 0);
      }
      return 0;
    });
  }, [leads, filterStatus, filterSquad, searchQuery, sortBy]);

  const handleCopyEmail = (email: string) => {
    navigator.clipboard.writeText(email);
    setCopiedEmail(email);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const extractPhoneFromBrief = (brief?: string): string => {
    if (!brief) return '';
    const match = brief.match(/Client Phone \/ WhatsApp:\s*([^\n\r]+)/i) || 
                  brief.match(/Phone:\s*([^\n\r]+)/i);
    return match ? match[1].trim() : '';
  };

  const getEffectiveLeadPhone = (lead: Lead): string => {
    return lead.clientPhone || lead.phone || extractPhoneFromBrief(lead.brief) || '';
  };

  const handleWhatsAppClient = (lead: Lead) => {
    const clientName = lead.clientName || 'Client';
    const phone = getEffectiveLeadPhone(lead);
    const waGreeting = `Hello ${clientName},\n\nThis is ${currentUser?.name || 'DigiHust Operations'} from DigiHust Executive Leadership. We received your project inquiry for "${lead.title || 'Digital Solution'}" and would love to coordinate your project discovery alignment.\n\nWhen would you be available for a brief 15-minute alignment call?`;

    if (phone && phone.trim()) {
      const cleanDigits = phone.replace(/[^0-9]/g, '');
      if (cleanDigits.length >= 7) {
        const url = `https://api.whatsapp.com/send?phone=${cleanDigits}&text=${encodeURIComponent(waGreeting)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        showToast(`Opening WhatsApp chat with ${clientName}`, 'success', 'WhatsApp Launched');
        return;
      }
    }

    setPhonePromptLead(lead);
    setManualPhoneInput('');
  };

  const handleEmailClient = (lead: Lead, provider: 'gmail' | 'mailto' = 'gmail') => {
    const clientEmail = lead.clientEmail || lead.email;
    if (!clientEmail) {
      showToast('No email address found for this lead.', 'error', 'Missing Email');
      return;
    }
    const clientName = lead.clientName || 'Client';
    const subject = `DigiHust Discovery: Next Steps for ${lead.title || 'Your Project'}`;
    const body = `Hello ${clientName},\n\nThank you for reaching out to DigiHust regarding "${lead.title || 'your digital project'}". We have reviewed your initial specifications and are excited about the opportunity to partner with you.\n\nWe would love to schedule a brief 15-minute discovery call to align on milestones, technical requirements, and target timeline.\n\nPlease let us know what time works best for you this week.\n\nBest regards,\n${currentUser?.name || 'DigiHust Operations Team'}\nDigiHust Executive Leadership\nhttps://www.digihust.tech`;

    if (provider === 'gmail') {
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(clientEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.open(gmailUrl, '_blank', 'noopener,noreferrer');
      showToast(`Opening Gmail compose for ${clientEmail}`, 'success', 'Gmail Launched');
    } else {
      const mailtoUrl = `mailto:${clientEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailtoUrl;
      showToast(`Launching desktop email client`, 'info', 'Mail Launched');
    }
    setActiveEmailDropdownLeadId(null);
  };

  const handleCopyEmailDraft = (lead: Lead) => {
    const clientName = lead.clientName || 'Client';
    const draft = `Subject: DigiHust Discovery: Next Steps for ${lead.title || 'Your Project'}\n\nHello ${clientName},\n\nThank you for reaching out to DigiHust regarding "${lead.title || 'your digital project'}". We have reviewed your initial specifications and are excited about the opportunity to partner with you.\n\nWe would love to schedule a brief 15-minute discovery call to align on milestones, technical requirements, and target timeline.\n\nPlease let us know what time works best for you this week.\n\nBest regards,\n${currentUser?.name || 'DigiHust Operations Team'}\nDigiHust Executive Leadership\nhttps://www.digihust.tech`;
    navigator.clipboard.writeText(draft);
    showToast('Email draft template copied to clipboard!', 'success', 'Draft Copied');
    setActiveEmailDropdownLeadId(null);
  };

  const handleSaveManualPhoneAndLaunch = async () => {
    if (!phonePromptLead) return;
    const trimmed = manualPhoneInput.trim();
    const cleanDigits = trimmed.replace(/[^0-9]/g, '');
    if (cleanDigits.length < 7) {
      showToast('Please enter a valid phone number with country code (e.g. +92 322 6806396).', 'error', 'Invalid Phone');
      return;
    }

    const lead = phonePromptLead;
    lead.clientPhone = trimmed;
    lead.phone = trimmed;

    const clientName = lead.clientName || 'Client';
    const waGreeting = `Hello ${clientName},\n\nThis is ${currentUser?.name || 'DigiHust Operations'} from DigiHust Executive Leadership. We received your project inquiry for "${lead.title || 'Digital Solution'}" and would love to coordinate your project discovery alignment.\n\nWhen would you be available for a brief 15-minute alignment call?`;
    const url = `https://api.whatsapp.com/send?phone=${cleanDigits}&text=${encodeURIComponent(waGreeting)}`;
    // Open before awaiting so the popup is still tied to the click
    window.open(url, '_blank', 'noopener,noreferrer');
    setPhonePromptLead(null);

    // LOGIC-002: report the real save result
    const result = await dbService.updateLead(lead.id, { clientPhone: trimmed, phone: trimmed });
    if (result.success) {
      showToast(`Phone saved and WhatsApp launched for ${clientName}`, 'success', 'Connected');
    } else {
      showToast(`WhatsApp launched for ${clientName}, but the phone number was not saved: ${result.error || 'unknown error'}`, 'warning', 'Phone Not Saved');
    }
  };

  const handleTestWhatsAppDispatch = async () => {
    setTestStatus({ loading: true, message: 'Dispatching test notification to DigiHust Leadership WhatsApp numbers (+923226806396 / +923206806396)...' });
    try {
      const res = await notificationService.dispatchLeadWhatsApp({
        name: currentUser?.name || 'DigiHust Executive',
        email: currentUser?.email || 'digihust@gmail.com',
        services: ['Test WhatsApp Alert Gateway'],
        description: 'Automated gateway connectivity test from DigiHust Management Portal',
        isTest: true,
      });

      if (res.success) {
        setTestStatus({
          loading: false,
          success: true,
          message: '✓ Test WhatsApp alert dispatched successfully! Check WhatsApp on +923226806396 / +923206806396.',
        });
        showToast('Test WhatsApp alert dispatched!', 'success', 'WhatsApp Gateway');
      } else {
        setTestStatus({
          loading: false,
          success: false,
          message: res.details || 'Delivery unconfirmed. Check the WhatsApp provider settings in the hosting environment.',
        });
        showToast('WhatsApp alert delivery unconfirmed', 'warning', 'Gateway Notice');
      }
    } catch (err: any) {
      setTestStatus({
        loading: false,
        success: false,
        message: err?.message || 'Failed to dispatch test notification.',
      });
    }
  };

  const openConvertModal = (lead: Lead) => {
    setConvertingLead(lead);
    const initialSquad: GroupId = (lead.suggestedGroupId || lead.groupId || lead.targetGroupId || 'tech') as GroupId;
    setTargetSquad(initialSquad);

    const squadLeader = users.find(u => u.groupId === initialSquad && (u.role === 'group_leader' || u.roleTier === 'group_leader'));
    setAssignedLeaderId(squadLeader ? squadLeader.id : users[0]?.id || '');
    setTotalBudget(lead.budgetEstimate || 3000);
    setExternalCosts(0);
    setSplitMgmt(20);
    setSplitLeader(10);
    setSplitFreelancer(70);
  };

  const handleConfirmConvert = async () => {
    if (!convertingLead || isConverting) return;
    setIsConverting(true);
    // LOGIC-002: keep the modal open if the project was not saved (the context shows the error)
    const result = await reviewLeadToProject(
      convertingLead.id,
      targetSquad,
      assignedLeaderId,
      totalBudget,
      externalCosts,
      false,
      0,
      splitMgmt,
      splitLeader,
      splitFreelancer
    );
    setIsConverting(false);
    if (result.success) setConvertingLead(null);
  };

  const renderStatusBadge = (rawStatus: string, leadId: string) => {
    const status = getNormalizedStatus(rawStatus);

    const styleMap = {
      new_lead: {
        backgroundColor: 'var(--portal-accent-soft)',
        color: 'var(--p-accent-text)',
        borderColor: 'var(--portal-border)',
      },
      under_review: {
        backgroundColor: 'var(--portal-status-locked-soft)',
        color: 'var(--portal-status-locked)',
        borderColor: 'var(--portal-border)',
      },
      assigned: {
        backgroundColor: 'var(--portal-status-converted-bg)',
        color: 'var(--portal-status-converted-text)',
        borderColor: 'var(--portal-border)',
      },
      completed: {
        backgroundColor: 'var(--portal-status-active-soft)',
        color: 'var(--portal-status-active)',
        borderColor: 'var(--portal-border)',
      },
    }[status];

    return (
      <div className="relative inline-flex items-center">
        <select
          value={status}
          onChange={(e) => updateLeadStatus(leadId, e.target.value as PipelineStage)}
          aria-label="Inquiry status"
          className="appearance-none h-7 pl-3 pr-7 rounded-full text-xs font-medium border cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] transition-colors"
          style={styleMap}
        >
          <option value="new_lead" className="bg-[var(--bg-surface)] text-[var(--text-heading)]">New</option>
          <option value="under_review" className="bg-[var(--bg-surface)] text-[var(--text-heading)]">Under review</option>
          <option value="assigned" className="bg-[var(--bg-surface)] text-[var(--text-heading)]">Converted</option>
          <option value="completed" className="bg-[var(--bg-surface)] text-[var(--text-heading)]">Completed</option>
        </select>
        <ChevronDown
          className="w-[18px] h-[18px] right-1.5 top-1/2 -translate-y-1/2 absolute opacity-70 pointer-events-none"
          style={{ color: styleMap.color }}
        />
      </div>
    );
  };

  const pipelineFormatted = formatPipelineCurrency(stats.totalEstimatedValue);
  const hasActiveLeadFilters = Boolean(searchQuery.trim() || filterStatus !== 'all' || filterSquad !== 'all');
  const clearLeadFilters = () => {
    setSearchQuery('');
    setFilterStatus('all');
    setFilterSquad('all');
  };

  return (
    <div ref={menusContainerRef} className="space-y-6">
      {/* Stat Strip: Five Equal Neutral Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div
          className="p-4 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--portal-text-muted)' }}>
            Total inbound
          </span>
          <div className="text-2xl font-semibold tabular-nums mt-1.5" style={{ color: 'var(--portal-text)' }}>
            {stats.total}
          </div>
        </div>

        <div
          className="p-4 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: 'var(--portal-text-muted)' }}>
            {stats.newCount > 0 && (
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--portal-status-locked)' }}
              />
            )}
            <span>New leads</span>
          </span>
          <div
            className="text-2xl font-semibold tabular-nums mt-1.5"
            style={{ color: stats.newCount > 0 ? 'var(--portal-status-locked)' : 'var(--portal-text)' }}
          >
            {stats.newCount}
          </div>
        </div>

        <div
          className="p-4 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--portal-text-muted)' }}>
            In review
          </span>
          <div className="text-2xl font-semibold tabular-nums mt-1.5" style={{ color: 'var(--portal-text)' }}>
            {stats.reviewCount}
          </div>
        </div>

        <div
          className="p-4 border dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--portal-text-muted)' }}>
            Converted
          </span>
          <div className="text-2xl font-semibold tabular-nums mt-1.5" style={{ color: 'var(--portal-text)' }}>
            {stats.assignedCount}
          </div>
        </div>

        <div
          className="p-4 border col-span-2 sm:col-span-1 dh-portal-card-hover"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span className="text-xs font-semibold uppercase tracking-wider block" style={{ color: 'var(--portal-text-muted)' }}>
            Pipeline value
          </span>
          <div
            title={pipelineFormatted.full}
            className="text-2xl font-semibold tabular-nums mt-1.5 break-words"
            style={{ color: 'var(--portal-text)' }}
          >
            {pipelineFormatted.display}
          </div>
        </div>
      </div>

      {/* Toolbar: Wrapping status pills (NO counts, NO horizontal scrollbar) + Search / Selects / WhatsApp button */}
      <div
        className="p-4 border space-y-4"
        style={{
          backgroundColor: 'var(--portal-surface)',
          borderColor: 'var(--portal-border)',
          borderRadius: '12px',
        }}
      >
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter inquiries by status">
            {[
              { id: 'all', label: 'All' },
              { id: 'new_lead', label: 'New' },
              { id: 'under_review', label: 'In review' },
              { id: 'assigned', label: 'Converted' },
              { id: 'completed', label: 'Completed' },
            ].map((tab) => {
              const active = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterStatus(tab.id)}
                  className="px-3.5 h-9 rounded-full text-xs font-medium border cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: active ? 'var(--portal-accent)' : 'var(--p-surface-subtle)',
                    borderColor: active ? 'var(--portal-accent)' : 'var(--portal-border)',
                    color: active ? 'var(--portal-accent-contrast)' : 'var(--portal-text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px] sm:w-56">
              <Search
                className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--portal-text-muted)' }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, email, scope..."
                aria-label="Search inquiries"
                className="w-full h-10 pl-9 pr-8 rounded-[8px] border text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                style={{
                  backgroundColor: 'var(--portal-input-bg)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="w-7 h-7 inline-flex items-center justify-center rounded-[8px] absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
                  style={{ color: 'var(--portal-text-muted)' }}
                >
                  <X className="w-[18px] h-[18px]" />
                </button>
              )}
            </div>

            <select
              value={filterSquad}
              onChange={(e) => setFilterSquad(e.target.value)}
              aria-label="Filter by division"
              className="h-10 px-3 rounded-[8px] border text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            >
              <option value="all">All Divisions</option>
              <option value="tech">Tech & Engineering</option>
              <option value="creative">Creative & Design</option>
              <option value="data">AI & Automation</option>
              <option value="growth">Growth & Marketing</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort inquiries"
              className="h-10 px-3 rounded-[8px] border text-xs font-medium cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
              style={{
                backgroundColor: 'var(--portal-input-bg)',
                borderColor: 'var(--portal-border)',
                color: 'var(--portal-text)',
              }}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest_budget">Highest Budget</option>
            </select>

            <button
              type="button"
              onClick={() => setShowGatewayConfig(!showGatewayConfig)}
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-[8px] border text-xs font-medium cursor-pointer transition-colors hover:bg-[var(--p-sidebar-pill-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
              style={{
                borderColor: 'var(--portal-border)',
                backgroundColor: 'var(--portal-surface)',
                color: 'var(--portal-text)',
              }}
            >
              <Zap className="w-[18px] h-[18px]" style={{ color: 'var(--portal-text-secondary)' }} />
              <span>{showGatewayConfig ? 'Hide Gateway' : 'WhatsApp Gateway & Tester'}</span>
            </button>
          </div>
        </div>

        {showGatewayConfig && (
          <div className="pt-4 border-t space-y-4" style={{ borderColor: 'var(--portal-border)' }}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--portal-text)' }}>
                  <Zap className="w-[18px] h-[18px]" style={{ color: 'var(--portal-status-active)' }} />
                  <span>Executive WhatsApp Automation Gateway</span>
                </h4>
                <p className="text-xs mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                  Direct automated alerts dispatched on submission to DigiHust numbers: <strong className="tabular-nums">+923226806396</strong> & <strong className="tabular-nums">+923206806396</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestWhatsAppDispatch}
                disabled={testStatus?.loading}
                className="inline-flex items-center gap-2 px-4 h-9 rounded-[8px] bg-[var(--portal-accent)] hover:bg-[var(--p-accent-hover)] disabled:opacity-50 text-[var(--portal-accent-contrast)] text-xs font-medium cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Send className={`w-[18px] h-[18px] ${testStatus?.loading ? 'animate-spin' : ''}`} />
                <span>{testStatus?.loading ? 'Dispatching Test...' : 'Send Live Test Alert to WhatsApp'}</span>
              </button>
            </div>

            {testStatus && (
              <div
                className="p-3.5 rounded-[8px] text-xs font-medium border flex items-start gap-2.5"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--portal-border)',
                  color: 'var(--portal-text)',
                }}
              >
                {testStatus.success ? (
                  <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" style={{ color: 'var(--portal-status-active)' }} />
                ) : testStatus.loading ? (
                  <RefreshCw className="w-[18px] h-[18px] animate-spin shrink-0 mt-0.5" style={{ color: 'var(--portal-accent-text)' }} />
                ) : (
                  <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" style={{ color: 'var(--portal-status-locked)' }} />
                )}
                <div className="flex-1">
                  <p className="font-semibold">{testStatus.message}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div
                className="p-4 border space-y-2"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--portal-border)',
                  borderRadius: '12px',
                }}
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--portal-text)' }}>
                    <Key className="w-[18px] h-[18px]" style={{ color: 'var(--portal-accent-text)' }} />
                    <span>Method 1: Free CallMeBot Personal API</span>
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <a
                      href="https://wa.me/34623786449?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium hover:underline flex items-center gap-1"
                      style={{ color: 'var(--portal-accent-text)' }}
                    >
                      <span>Bot #1</span>
                      <ExternalLink className="w-[18px] h-[18px]" />
                    </a>
                    <span style={{ color: 'var(--portal-text-muted)' }}>·</span>
                    <a
                      href="https://wa.me/34911061462?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium hover:underline flex items-center gap-1"
                      style={{ color: 'var(--portal-accent-text)' }}
                    >
                      <span>Bot #2</span>
                      <ExternalLink className="w-[18px] h-[18px]" />
                    </a>
                  </div>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                  Receive free WhatsApp alerts directly to your phone. Send <code className="px-1 py-0.5 rounded">I allow callmebot to send me messages</code> to <strong>+34 623 78 64 49</strong> or <strong>+34 911 06 14 62</strong> on WhatsApp, then give the returned API key to the site administrator.
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                  The key is set on the server as <code className="px-1 py-0.5 rounded">CALLMEBOT_API_KEY</code>. It is never entered or stored in the portal.
                </p>
              </div>

              <div
                className="p-4 border space-y-2"
                style={{
                  backgroundColor: 'var(--p-surface-subtle)',
                  borderColor: 'var(--portal-border)',
                  borderRadius: '12px',
                }}
              >
                <span className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--portal-text)' }}>
                  <ExternalLink className="w-[18px] h-[18px]" style={{ color: 'var(--portal-accent-text)' }} />
                  <span>Method 2: Custom Webhook / n8n / Zapier / UltraMsg</span>
                </span>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                  Forward new client inquiry payloads directly to your custom webhook URL, Telegram bot, or Green-API / UltraMsg instance.
                </p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                  The webhook URL is set on the server as <code className="px-1 py-0.5 rounded">WHATSAPP_WEBHOOK_URL</code>. It is never entered or stored in the portal.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Inquiry List (Desktop table-like rows + mobile cards; NO nested dark boxes) */}
      {filteredLeads.length === 0 ? (
        <div
          className="p-12 border text-center space-y-3"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-full border inline-flex items-center justify-center mx-auto"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text-muted)',
            }}
          >
            <Inbox className="w-[18px] h-[18px]" />
          </span>
          <p className="text-sm font-medium" style={{ color: 'var(--portal-text-muted)' }}>
            {hasActiveLeadFilters
              ? 'No client inquiries match your current search or filter criteria.'
              : 'No client inquiries submitted yet.'}
          </p>
          {hasActiveLeadFilters && (
            <button
              type="button"
              onClick={clearLeadFilters}
              className="px-3.5 h-8 rounded-[8px] text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div
          className="border overflow-visible"
          style={{
            backgroundColor: 'var(--portal-surface)',
            borderColor: 'var(--portal-border)',
            borderRadius: '12px',
          }}
        >
          {/* Desktop Column Headers */}
          <div
            className="hidden lg:grid lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.25fr)_minmax(0,1fr)_168px_auto] gap-4 px-5 py-3 text-xs font-semibold uppercase tracking-wider border-b"
            style={{
              backgroundColor: 'var(--p-surface-subtle)',
              borderColor: 'var(--portal-border)',
              color: 'var(--portal-text-muted)',
              borderTopLeftRadius: '12px',
              borderTopRightRadius: '12px',
            }}
          >
            <span>Client</span>
            <span>Budget & timeline</span>
            <span>Division</span>
            <span>Status</span>
            <span className="text-right">Actions</span>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--portal-border)' }}>
            {filteredLeads.map((lead) => {
              const isExpanded = expandedLeadId === lead.id;
              const isScopeLongExpanded = expandedLongScopeIds.has(lead.id);
              const normStatus = getNormalizedStatus(lead.status);
              const clientName = lead.clientName || 'Anonymous Client';
              const clientEmail = lead.clientEmail || lead.email || '';
              const company = (lead.clientCompany || lead.companyName || '').trim();
              const budgetMeta = formatLeadBudget(lead.budgetRange, lead.budgetEstimate, lead.currency);
              const timeline = lead.timeline || 'Flexible';
              const fullScope = (lead.brief || lead.scopeDescription || '').trim();
              const attachmentUrl = lead.attachmentUrl;
              const attachmentName = lead.attachmentName || 'Attached Document';
              const squadId = lead.suggestedGroupId || lead.groupId || lead.targetGroupId || 'tech';
              const squadObj = groups.find(g => g.id === squadId);
              const clientPhone = getEffectiveLeadPhone(lead);
              const isLongScope = fullScope.length > 220;
              const dateLabel = lead.createdAt
                ? new Date(lead.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                : 'Recent';

              return (
                <div key={lead.id} style={{ borderColor: 'var(--portal-border)' }}>
                  <div className="p-4 lg:px-5 lg:py-4 grid grid-cols-1 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.25fr)_minmax(0,1fr)_168px_auto] gap-3 lg:gap-4 items-center transition-colors hover:bg-[var(--p-sidebar-pill-hover)]">
                    {/* Col 1: Client */}
                    <button
                      type="button"
                      onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                      className="flex items-start gap-3 text-left min-w-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] rounded-[8px]"
                    >
                      <span
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center text-xs font-semibold shrink-0 mt-0.5"
                        style={{
                          backgroundColor: 'var(--p-surface-subtle)',
                          border: '1px solid var(--portal-border)',
                          color: 'var(--portal-text-secondary)',
                        }}
                      >
                        {clientName.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {normStatus === 'new_lead' && (
                            <span
                              aria-label="Unreviewed inquiry"
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: 'var(--portal-accent)' }}
                            />
                          )}
                          <span className="text-sm font-semibold break-words" style={{ color: 'var(--portal-text)' }}>
                            {clientName}
                          </span>
                        </div>
                        {company && (
                          <div className="text-xs break-words" style={{ color: 'var(--portal-text-muted)' }}>
                            {company}
                          </div>
                        )}
                        <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                          {dateLabel}
                        </div>
                      </div>
                    </button>

                    {/* Col 2: Budget & Timeline */}
                    <div
                      onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                      className="min-w-0 cursor-pointer"
                    >
                      <div
                        title={budgetMeta.full}
                        className="text-xs font-semibold tabular-nums break-words"
                        style={{ color: 'var(--portal-text)' }}
                      >
                        {budgetMeta.display}
                      </div>
                      <div className="text-xs tabular-nums truncate" style={{ color: 'var(--portal-text-muted)' }}>
                        {timeline}
                      </div>
                    </div>

                    {/* Col 3: Division */}
                    <div
                      onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                      className="text-xs font-medium cursor-pointer truncate"
                      style={{ color: 'var(--portal-text-secondary)' }}
                    >
                      {squadObj?.name.split('&')[0].trim() || squadId.toUpperCase()}
                    </div>

                    {/* Col 4: Status */}
                    <div className="flex items-center">
                      {renderStatusBadge(lead.status, lead.id)}
                    </div>

                    {/* Col 5: Actions */}
                    <div data-lead-menu-root="true" className="flex flex-wrap items-center lg:justify-end gap-1.5">
                      {normStatus !== 'assigned' && normStatus !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => openConvertModal(lead)}
                          className="inline-flex items-center gap-1.5 px-3 h-8 rounded-[8px] border text-xs font-medium cursor-pointer transition-colors hover:bg-[var(--portal-accent-soft)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            borderColor: 'var(--portal-accent)',
                            color: 'var(--portal-accent-text)',
                            backgroundColor: 'transparent',
                          }}
                        >
                          <Briefcase className="w-[18px] h-[18px]" />
                          <span>Convert to sprint</span>
                        </button>
                      )}

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleWhatsAppClient(lead)}
                          aria-label={`WhatsApp ${clientName}`}
                          title={clientPhone ? `WhatsApp ${clientPhone}` : 'WhatsApp Client'}
                          className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer transition-colors hover:bg-[var(--portal-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text-secondary)',
                          }}
                        >
                          <MessageSquare className="w-[18px] h-[18px]" />
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              setOverflowLeadId(null);
                              setActiveEmailDropdownLeadId(activeEmailDropdownLeadId === lead.id ? null : lead.id);
                            }}
                            aria-label={`Email options for ${clientName}`}
                            aria-haspopup="menu"
                            aria-expanded={activeEmailDropdownLeadId === lead.id}
                            title="Email client"
                            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer transition-colors hover:bg-[var(--portal-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                            style={{
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text-secondary)',
                            }}
                          >
                            <Mail className="w-[18px] h-[18px]" />
                          </button>

                          {activeEmailDropdownLeadId === lead.id && (
                            <div role="menu" aria-label="Email options" className="dh-portal-overflow-menu" style={{ minWidth: '210px' }}>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleEmailClient(lead, 'gmail')}
                                className="dh-portal-overflow-item"
                                style={{ color: 'var(--portal-text)' }}
                              >
                                <Mail className="w-[18px] h-[18px]" style={{ color: 'var(--portal-accent-text)' }} />
                                <span>Open in Gmail Web</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleEmailClient(lead, 'mailto')}
                                className="dh-portal-overflow-item"
                                style={{ color: 'var(--portal-text)' }}
                              >
                                <ExternalLink className="w-[18px] h-[18px]" style={{ color: 'var(--portal-text-muted)' }} />
                                <span>Default Mail App</span>
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => handleCopyEmailDraft(lead)}
                                className="dh-portal-overflow-item"
                                style={{ color: 'var(--portal-text)' }}
                              >
                                <Copy className="w-[18px] h-[18px]" style={{ color: 'var(--portal-text-muted)' }} />
                                <span>Copy Discovery Draft</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => clientEmail && handleCopyEmail(clientEmail)}
                          disabled={!clientEmail}
                          aria-label={clientEmail ? `Copy email ${clientEmail}` : 'No email to copy'}
                          title={copiedEmail === clientEmail ? 'Copied' : 'Copy email'}
                          className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer transition-colors hover:bg-[var(--portal-surface)] disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            borderColor: 'var(--portal-border)',
                            color: copiedEmail === clientEmail ? 'var(--portal-accent-text)' : 'var(--portal-text-secondary)',
                          }}
                        >
                          {copiedEmail === clientEmail ? (
                            <Check className="w-[18px] h-[18px]" />
                          ) : (
                            <Copy className="w-[18px] h-[18px]" />
                          )}
                        </button>

                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveEmailDropdownLeadId(null);
                              setOverflowLeadId(overflowLeadId === lead.id ? null : lead.id);
                            }}
                            aria-label={`More actions for ${clientName}`}
                            aria-haspopup="menu"
                            aria-expanded={overflowLeadId === lead.id}
                            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer transition-colors hover:bg-[var(--portal-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                            style={{
                              borderColor: 'var(--portal-border)',
                              color: 'var(--portal-text-secondary)',
                            }}
                          >
                            <MoreHorizontal className="w-[18px] h-[18px]" />
                          </button>

                          {overflowLeadId === lead.id && (
                            <div role="menu" aria-label="More inquiry actions" className="dh-portal-overflow-menu">
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOverflowLeadId(null);
                                  setDeleteConfirmId(lead.id);
                                }}
                                className="dh-portal-overflow-item"
                                style={{ color: 'var(--portal-status-danger)' }}
                              >
                                <Trash2 className="w-[18px] h-[18px] shrink-0" />
                                <span>Delete inquiry</span>
                              </button>
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedLeadId(isExpanded ? null : lead.id)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `Collapse ${clientName} details` : `Expand ${clientName} details`}
                          className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center border cursor-pointer transition-colors hover:bg-[var(--portal-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                          style={{
                            borderColor: 'var(--portal-border)',
                            color: 'var(--portal-text-secondary)',
                          }}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-[18px] h-[18px]" />
                          ) : (
                            <ChevronDown className="w-[18px] h-[18px]" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Detail Area (clean surface, NO nested boxes) */}
                  {isExpanded && (
                    <div
                      className="px-5 py-4 grid grid-cols-1 md:grid-cols-2 gap-6"
                      style={{ backgroundColor: 'var(--p-surface-subtle)' }}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--portal-text-muted)' }}>
                            Project scope
                          </span>
                          {isLongScope && (
                            <button
                              type="button"
                              onClick={() => {
                                setExpandedLongScopeIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(lead.id)) next.delete(lead.id);
                                  else next.add(lead.id);
                                  return next;
                                });
                              }}
                              className="text-xs font-medium hover:underline cursor-pointer"
                              style={{ color: 'var(--portal-accent-text)' }}
                            >
                              {isScopeLongExpanded ? 'Collapse scope' : 'Read more'}
                            </button>
                          )}
                        </div>
                        <p
                          className={`text-sm leading-relaxed whitespace-pre-line break-words ${
                            isLongScope && !isScopeLongExpanded ? 'line-clamp-4' : ''
                          }`}
                          style={{ color: 'var(--portal-text-secondary)' }}
                        >
                          {fullScope || 'No detailed scope provided.'}
                        </p>
                      </div>

                      <dl className="space-y-2.5 text-xs">
                        <div className="flex items-start justify-between gap-4">
                          <dt className="uppercase tracking-wider font-semibold shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                            Email
                          </dt>
                          <dd className="flex items-center gap-1.5 min-w-0 justify-end">
                            <span className="tabular-nums break-all text-right" style={{ color: 'var(--portal-text)' }}>
                              {clientEmail || 'Not provided'}
                            </span>
                            {clientEmail && (
                              <button
                                type="button"
                                onClick={() => handleCopyEmail(clientEmail)}
                                aria-label="Copy client email"
                                title={copiedEmail === clientEmail ? 'Copied' : 'Copy email'}
                                className="w-7 h-7 rounded-[8px] inline-flex items-center justify-center shrink-0 cursor-pointer"
                                style={{ color: copiedEmail === clientEmail ? 'var(--portal-accent-text)' : 'var(--portal-text-muted)' }}
                              >
                                {copiedEmail === clientEmail ? (
                                  <Check className="w-[18px] h-[18px]" />
                                ) : (
                                  <Copy className="w-[18px] h-[18px]" />
                                )}
                              </button>
                            )}
                          </dd>
                        </div>

                        <div className="flex items-start justify-between gap-4">
                          <dt className="uppercase tracking-wider font-semibold shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                            Phone
                          </dt>
                          <dd className="tabular-nums text-right break-words" style={{ color: 'var(--portal-text)' }}>
                            {clientPhone || 'Not provided'}
                          </dd>
                        </div>

                        <div className="flex items-start justify-between gap-4">
                          <dt className="uppercase tracking-wider font-semibold shrink-0" style={{ color: 'var(--portal-text-muted)' }}>
                            Attachment
                          </dt>
                          <dd className="min-w-0 text-right">
                            {attachmentUrl ? (
                              safeUrl(attachmentUrl) ? (
                                <a
                                  href={safeUrl(attachmentUrl)!}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-medium hover:underline break-all"
                                  style={{ color: 'var(--portal-accent-text)' }}
                                >
                                  <Paperclip className="w-[18px] h-[18px] shrink-0" />
                                  <span>{attachmentName}</span>
                                  <ExternalLink className="w-[18px] h-[18px] shrink-0" />
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 break-all" style={{ color: 'var(--portal-text-muted)' }}>
                                  <Paperclip className="w-[18px] h-[18px] shrink-0" />
                                  <span>{attachmentName}</span>
                                </span>
                              )
                            ) : (
                              <span style={{ color: 'var(--portal-text-muted)' }}>None attached</span>
                            )}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── CONVERT LEAD TO PROJECT / SPRINT MODAL ── */}
      <PortalModal
        open={Boolean(convertingLead)}
        onClose={() => setConvertingLead(null)}
        labelledBy="lead-convert-modal-title"
        maxWidthClassName="max-w-xl"
        panelClassName="p-6 sm:p-8 space-y-6 max-h-[90vh] overflow-y-auto"
      >
        {convertingLead && (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--brand-teal-subtle)] border border-[var(--brand-teal)]/30 flex items-center justify-center text-[var(--brand-teal)]">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="lead-convert-modal-title" className="font-display font-extrabold text-xl text-[var(--text-heading)]">
                    Convert to Managed Project
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Launch active sprint delivery for {convertingLead.clientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setConvertingLead(null)}
                className="text-[var(--text-muted)] hover:text-[var(--text-heading)] p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-heading)] mb-1">
                    Assign Delivery Squad
                  </label>
                  <select
                    value={targetSquad}
                    onChange={(e) => {
                      const newG = e.target.value as GroupId;
                      setTargetSquad(newG);
                      const leader = users.find(u => u.groupId === newG && (u.role === 'group_leader' || u.roleTier === 'group_leader'));
                      if (leader) setAssignedLeaderId(leader.id);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)] font-semibold"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-heading)] mb-1">
                    Assigned Technical / Squad Leader
                  </label>
                  <select
                    value={assignedLeaderId}
                    onChange={(e) => setAssignedLeaderId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-xs bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)] font-semibold"
                  >
                    {users
                      .filter(u => u.groupId === targetSquad)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.title})
                        </option>
                      ))}
                    {users
                      .filter(u => u.groupId !== targetSquad)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} ({u.title} - {u.groupId?.toUpperCase()})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-heading)] mb-1">
                      Total Project Budget (USD)
                    </label>
                    <input
                      type="number"
                      value={totalBudget}
                      onChange={(e) => setTotalBudget(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)] font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--text-heading)] mb-1">
                      External Costs / Deposit (USD)
                    </label>
                    <input
                      type="number"
                      value={externalCosts}
                      onChange={(e) => setExternalCosts(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2.5 rounded-xl text-xs bg-[var(--bg-page)] border border-[var(--border-subtle)] text-[var(--text-heading)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-teal)] font-semibold"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3">
                  <span className="text-xs font-extrabold text-[var(--text-heading)] block">
                    DigiHust Revenue Split Policy
                  </span>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] font-bold block uppercase">Management</span>
                      <span className="font-extrabold text-sm text-[var(--brand-teal)]">{splitMgmt}%</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] font-bold block uppercase">Squad Lead</span>
                      <span className="font-extrabold text-sm text-[var(--p-accent-text)]">{splitLeader}%</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                      <span className="text-[10px] text-[var(--text-muted)] font-bold block uppercase">Specialists</span>
                      <span className="font-extrabold text-sm text-[var(--p-status-active)]">{splitFreelancer}%</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => setConvertingLead(null)}
                  className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-page)] transition-colors duration-150 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmConvert}
                  disabled={isConverting}
                  className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold transition-colors duration-150 shadow-md flex items-center space-x-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{isConverting ? 'Launching…' : 'Launch Sprint in Workspace'}</span>
                </button>
              </div>
          </>
        )}
      </PortalModal>

      {/* ── DELETE CONFIRMATION MODAL ── */}
      <PortalModal
        open={Boolean(deleteConfirmId)}
        onClose={() => setDeleteConfirmId(null)}
        labelledBy="lead-delete-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 space-y-4 text-center"
      >
        {deleteConfirmId && (
          <>
            <div className="w-12 h-12 rounded-2xl bg-[var(--p-danger-soft)] border border-[var(--p-danger-border)] text-[var(--p-status-danger)] flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 id="lead-delete-modal-title" className="font-display font-extrabold text-lg text-[var(--text-heading)]">
              Delete Client Inquiry?
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Are you sure you want to delete this lead from the pipeline ledger? This action cannot be undone.
            </p>
            <div className="flex items-center justify-center space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2.5 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--bg-page)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteLead(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="px-5 py-2.5 rounded-xl bg-[var(--p-status-danger)] hover:opacity-90 text-white text-xs font-bold transition-colors duration-150 shadow-md cursor-pointer"
              >
                Confirm Delete
              </button>
            </div>
          </>
        )}
      </PortalModal>

      {/* ── PHONE PROMPT MODAL (FOR LEADS WITHOUT PHONE) ── */}
      <PortalModal
        open={Boolean(phonePromptLead)}
        onClose={() => setPhonePromptLead(null)}
        labelledBy="lead-phone-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 space-y-4"
      >
        {phonePromptLead && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--p-success-soft)] border border-[var(--p-success-border)] text-[var(--p-status-active)] flex items-center justify-center">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="lead-phone-modal-title" className="font-display font-extrabold text-base text-[var(--text-heading)]">
                    WhatsApp Client Chat
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Connect with {phonePromptLead.clientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPhonePromptLead(null)}
                className="p-1 rounded-xl text-[var(--text-muted)] hover:bg-[var(--bg-page)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

              <div className="space-y-3 text-xs text-[var(--text-body)]">
                <p>
                  No phone number was recorded on this lead inquiry. Enter the client's phone or WhatsApp number below to launch the direct chat:
                </p>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-heading)] mb-1">
                    Client Phone / WhatsApp Number
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="tel"
                      value={manualPhoneInput}
                      onChange={(e) => setManualPhoneInput(e.target.value)}
                      placeholder="e.g. +92 322 6806396 or +1 415 555 2671"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--border-subtle)] text-xs text-[var(--text-heading)] bg-[var(--bg-page)] focus:outline-none focus:border-[var(--portal-accent)] font-mono"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase">Pre-Written Greeting</span>
                    <button
                      onClick={() => {
                        const clientName = phonePromptLead.clientName || 'Client';
                        const waGreeting = `Hello ${clientName},\n\nThis is ${currentUser?.name || 'DigiHust Operations'} from DigiHust Executive Leadership. We received your project inquiry for "${phonePromptLead.title || 'Digital Solution'}" and would love to coordinate your project discovery alignment.\n\nWhen would you be available for a brief 15-minute alignment call?`;
                        navigator.clipboard.writeText(waGreeting);
                        showToast('Greeting message copied to clipboard!', 'success', 'Copied');
                      }}
                      className="text-[10px] font-bold text-[var(--p-accent-text)] hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-2.5 h-2.5" />
                      <span>Copy Text</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] line-clamp-3 italic">
                    "Hello {phonePromptLead.clientName}, This is DigiHust Executive Leadership. We received your project inquiry..."
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  onClick={() => setPhonePromptLead(null)}
                  className="px-4 py-2 rounded-xl border border-[var(--border-subtle)] text-xs font-bold text-[var(--text-muted)] hover:bg-[var(--bg-page)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveManualPhoneAndLaunch}
                  className="px-5 py-2 rounded-xl bg-[var(--portal-accent)] hover:bg-[var(--p-accent-hover)] text-[var(--portal-accent-contrast)] text-xs font-bold transition-colors duration-150 shadow-md cursor-pointer flex items-center space-x-1.5"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Start WhatsApp Chat</span>
                </button>
              </div>
          </>
        )}
      </PortalModal>

    </div>
  );
};
