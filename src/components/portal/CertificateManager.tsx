import React, { useState, useEffect } from 'react';
import {
  Search, X, Eye, EyeOff,
  Trash2, Download, UploadCloud, Loader2, Link2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dbService } from '../../lib/dbService';
import { getCertificateDownloadUrl, safeUrl } from '../../lib/safeUrl';
import { markCertificatesSeen } from '../../lib/seenCertificates';
import { Certificate, CertificateType, User as UserType } from '../../types';
import { PageHeader, PortalModal, IdCell, StatusText, EmptyState, HIERARCHY_TIER_LABELS, getHierarchyBucket, sortUsersByHierarchy } from './ui';

function getDefaultTitleForType(type: CertificateType, user?: UserType | null): string {
  if (type === 'offer_letter') {
    return user?.roleTier === 'intern'
      ? 'Internship Offer Letter'
      : 'Specialist Engagement Offer Letter';
  }
  if (type === 'internship_certificate') return 'Certificate of Internship Completion';
  if (type === 'experience_certificate') return 'Official Certificate of Experience';
  if (type === 'appreciation') return 'Letter of Appreciation & Contribution';
  return 'Official Document';
}

export const CertificateManager: React.FC = () => {
  const {
    certificates, users, currentTier, currentUser, groups, siteContent,
    attachMemberDriveDocument, toggleCertificateLock, toggleCertificateHidden,
    updateCertificateDriveUrl, deleteCertificate, showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSquad, setSelectedSquad] = useState<string>('all');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('all');

  // Unified Document Dialog state ('add' | 'edit' | null)
  const [docDialogMode, setDocDialogMode] = useState<'add' | 'edit' | null>(null);
  const [docMember, setDocMember] = useState<UserType | null>(null);
  const [docAllowMemberPick, setDocAllowMemberPick] = useState(false);
  const [editingCert, setEditingCert] = useState<Certificate | null>(null);
  const [docType, setDocType] = useState<CertificateType>('offer_letter');
  const [docTitle, setDocTitle] = useState('');
  const [docDuration, setDocDuration] = useState('');
  const [docSourceType, setDocSourceType] = useState<'file' | 'url'>('file');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docFileUrl, setDocFileUrl] = useState('');
  const [docVisibility, setDocVisibility] = useState<'released' | 'locked'>('locked');
  const [docError, setDocError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Loading credentials vault...</p>
      </div>
    );
  }

  const isManagement = currentTier === 'ceo' || currentTier === 'manager';

  const closeDocDialog = () => {
    if (isSubmitting) return;
    setDocDialogMode(null);
    setDocMember(null);
    setEditingCert(null);
    setDocFile(null);
    setDocError(null);
  };

  const handleOpenAddDialog = (
    user: UserType,
    defaultType: CertificateType = 'offer_letter',
    allowMemberPick = false
  ) => {
    setDocDialogMode('add');
    setDocMember(user);
    setDocAllowMemberPick(allowMemberPick);
    setEditingCert(null);
    setDocType(defaultType);
    setDocTitle(getDefaultTitleForType(defaultType, user));
    setDocDuration(defaultType === 'offer_letter' ? '45 Days (Remote)' : '6 Months');
    setDocSourceType('file');
    setDocFile(null);
    setDocFileUrl('');
    setDocVisibility('locked');
    setDocError(null);
  };

  const handleOpenEditDialog = (cert: Certificate, memberObj?: UserType) => {
    const resolvedMember =
      memberObj ||
      (users || []).find((u) => u.id === cert.memberId) || {
        ...currentUser,
        id: cert.memberId,
        name: cert.memberName,
        memberId: cert.memberDghId,
      };
    setDocDialogMode('edit');
    setDocMember(resolvedMember);
    setDocAllowMemberPick(false);
    setEditingCert(cert);
    setDocType((cert.type as CertificateType) || 'other');
    setDocTitle(cert.documentTitle || cert.type.replace(/_/g, ' '));
    setDocDuration(cert.durationText || '');
    setDocFileUrl(cert.driveUrl || '');
    setDocSourceType(
      cert.driveUrl &&
        !cert.driveUrl.startsWith('data:') &&
        !cert.driveUrl.includes('storage/v1/object/public')
        ? 'url'
        : 'file'
    );
    setDocFile(null);
    setDocVisibility(cert.isLocked ? 'locked' : 'released');
    setDocError(null);
  };

  const handleDocDialogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docMember || !docDialogMode || isSubmitting) return;

    const cleanTitle = docTitle.trim();
    if (!cleanTitle) {
      setDocError('Please enter a document name.');
      return;
    }

    const trimmedUrl = docFileUrl.trim();
    if (docDialogMode === 'add') {
      if (docSourceType === 'url') {
        if (!trimmedUrl) {
          setDocError('Please enter a Google Drive or web link.');
          return;
        }
        if (!safeUrl(trimmedUrl)) {
          setDocError('Please enter a valid http:// or https:// link.');
          return;
        }
      } else if (!docFile && !trimmedUrl) {
        setDocError('Please choose a file to upload.');
        return;
      }
    } else if (docSourceType === 'url' && trimmedUrl && !safeUrl(trimmedUrl)) {
      setDocError('Please enter a valid http:// or https:// link.');
      return;
    }

    setDocError(null);
    setIsSubmitting(true);
    try {
      let finalUrl = trimmedUrl;
      if (docSourceType === 'file' && docFile) {
        const targetCertId =
          editingCert?.id ||
          `doc-${docType === 'offer_letter' ? 'off' : 'cert'}-${Math.random().toString(36).substring(2, 9)}`;
        const uploadedUrl = await dbService.uploadDocument(docMember.id, targetCertId, docFile);
        if (uploadedUrl) {
          finalUrl = uploadedUrl;
        }
      }

      const isLocked = docVisibility !== 'released';
      const isHidden = isLocked;

      if (docDialogMode === 'add') {
        attachMemberDriveDocument(docMember.id, {
          type: docType,
          documentTitle: cleanTitle,
          driveUrl: finalUrl,
          isLocked,
          isHidden,
          durationText: docDuration.trim() || undefined,
        });
        showToast('Document saved.', 'success');
      } else if (editingCert) {
        updateCertificateDriveUrl(
          editingCert.id,
          finalUrl,
          cleanTitle,
          isLocked,
          isHidden
        );
      }

      setDocDialogMode(null);
      setDocMember(null);
      setEditingCert(null);
      setDocFile(null);
    } catch (err) {
      console.error('Failed to save document:', err);
      setDocError('Could not save this document. Please try again.');
      showToast('Error saving document. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered & hierarchy-sorted members for Management table
  const pinnedIds: string[] = siteContent?.pinnedMemberIds || [];
  const filteredUsers = sortUsersByHierarchy(
    (users || []).filter((u) => {
      if (!u) return false;
      const matchesSearch =
        u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.memberId && u.memberId.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (u.title && u.title.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesSquad = selectedSquad === 'all' || u.groupId === selectedSquad;
      const matchesRole = selectedRoleFilter === 'all' || u.roleTier === selectedRoleFilter || u.role === selectedRoleFilter;
      return matchesSearch && matchesSquad && matchesRole;
    }),
    pinnedIds
  );

  const bucketCounts: Record<number, number> = {};
  filteredUsers.forEach((u) => {
    const b = getHierarchyBucket(u);
    bucketCounts[b] = (bucketCounts[b] || 0) + 1;
  });

  // Released vs Locked vs Hidden stats
  const totalCertsCount = (certificates || []).length;
  const releasedCertsCount = (certificates || []).filter(c => !c.isLocked).length;
  const lockedVisibleCount = (certificates || []).filter(c => c.isLocked && !c.isHidden).length;
  const lockedHiddenCount = (certificates || []).filter(c => c.isLocked && c.isHidden).length;

  // Member's own released certificates (for member/intern/leader view)
  const myCertificates = (certificates || []).filter(c => c.memberId === currentUser.id);
  const myReleasedCerts = myCertificates.filter(c => !c.isLocked);

  useEffect(() => {
    if (!isManagement && currentUser?.id && myReleasedCerts.length > 0) {
      markCertificatesSeen(
        currentUser.id,
        myReleasedCerts.map((c) => c.id)
      );
    }
  }, [isManagement, currentUser?.id, myReleasedCerts]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader
        title="Offer Letters & Experience Certificates"
        description={
          isManagement
            ? 'Upload PDF certificates, attach Google Drive offer letters, and manage member document release status.'
            : 'Access, view, and download your official DigiHust offer letters and certificates.'
        }
        primaryAction={
          isManagement ? (
            <button
              type="button"
              onClick={() => handleOpenAddDialog(users[0] || currentUser, 'offer_letter', true)}
              className="px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Add document
            </button>
          ) : undefined
        }
      />

      {/* Metric Counters (Management Only) */}
      {isManagement && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div
            className="p-4 border dh-portal-card-hover"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-md)',
            }}
          >
            <div className="text-xs font-medium mb-1" style={{ color: 'var(--portal-text-muted)' }}>Total Talent Pool</div>
            <div className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>{users.length}</div>
            <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Verified member identities</div>
          </div>
          <div
            className="p-4 border dh-portal-card-hover"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-md)',
            }}
          >
            <div className="text-xs font-medium mb-1" style={{ color: 'var(--portal-text-muted)' }}>Total Uploaded Docs</div>
            <div className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>{totalCertsCount}</div>
            <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Files & Drive links</div>
          </div>
          <div
            className="p-4 border dh-portal-card-hover"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-md)',
            }}
          >
            <div className="text-xs font-medium mb-1" style={{ color: 'var(--portal-text-muted)' }}>Released</div>
            <div className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>{releasedCertsCount}</div>
            <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Unlocked & downloadable</div>
          </div>
          <div
            className="p-4 border dh-portal-card-hover"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-md)',
            }}
          >
            <div className="text-xs font-medium mb-1" style={{ color: 'var(--portal-text-muted)' }}>Locked</div>
            <div className="font-semibold text-xl" style={{ color: 'var(--portal-text)' }}>
              {lockedVisibleCount} <span className="text-xs font-normal" style={{ color: 'var(--portal-text-muted)' }}>({lockedHiddenCount} hidden)</span>
            </div>
            <div className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Pending Executive release</div>
          </div>
        </div>
      )}

      {/* ── MEMBER / SPECIALIST / INTERN VIEW (MY CREDENTIALS) ── */}
      {!isManagement && (
        <div className="space-y-6">
          <div
            className="p-6 border space-y-6"
            style={{
              backgroundColor: 'var(--portal-surface)',
              borderColor: 'var(--portal-border)',
              borderRadius: 'var(--portal-radius-md)',
            }}
          >
            <div
              className="flex items-center justify-between pb-4 border-b"
              style={{ borderColor: 'var(--portal-border)' }}
            >
              <div>
                <h2 className="font-semibold text-base" style={{ color: 'var(--portal-text)' }}>
                  My Official Documents & Certificates
                </h2>
                <div className="text-xs flex items-center gap-1.5 mt-0.5" style={{ color: 'var(--portal-text-muted)' }}>
                  <span>Member ID:</span>
                  <IdCell value={currentUser.memberId || 'DGH2600001'} />
                </div>
              </div>
              <StatusText label={`${myReleasedCerts.length} Released`} tone="active" />
            </div>

            {myReleasedCerts.length === 0 ? (
              <EmptyState
                title="No Released Credentials Yet"
                description="Once DigiHust Management releases your official offer letters or certificates, they will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Released Documents */}
                {myReleasedCerts.map((cert) => {
                  const releaseRaw = cert.releasedAt || cert.issuedDate;
                  const releaseMs = releaseRaw ? Date.parse(releaseRaw) : NaN;
                  const releaseFormatted = Number.isFinite(releaseMs)
                    ? new Date(releaseMs).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : releaseRaw || 'Verified';

                  return (
                    <div
                      key={cert.id}
                      className="p-5 border space-y-4 flex flex-col justify-between dh-portal-card-hover"
                      style={{
                        backgroundColor: 'var(--portal-bg)',
                        borderColor: 'var(--portal-border)',
                        borderRadius: 'var(--portal-radius-md)',
                      }}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusText label="Released" tone="active" />
                          <span className="text-xs tabular-nums" style={{ color: 'var(--portal-text-muted)' }}>
                            Released: {releaseFormatted}
                          </span>
                        </div>

                        <div>
                          <h4 className="font-semibold text-base mb-1" style={{ color: 'var(--portal-text)' }}>
                            {cert.documentTitle || cert.type.replace(/_/g, ' ')}
                          </h4>
                          <p className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                            Role: {cert.roleTitle} · {cert.durationText || 'Verified Track'}
                          </p>
                        </div>
                      </div>

                      <div
                        className="pt-3 border-t flex items-center justify-end gap-2"
                        style={{ borderColor: 'var(--portal-border)' }}
                      >
                        {(() => {
                          const downloadUrl = getCertificateDownloadUrl(cert.driveUrl);
                          if (downloadUrl) {
                            return (
                              <a
                                href={downloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={
                                  cert.documentTitle
                                    ? `${cert.documentTitle.replace(/\s+/g, '_')}.pdf`
                                    : 'DigiHust_Credential.pdf'
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                                style={{
                                  borderRadius: 'var(--portal-radius-sm)',
                                  backgroundColor: 'var(--portal-accent)',
                                  color: 'var(--portal-accent-contrast)',
                                }}
                              >
                                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Download</span>
                              </a>
                            );
                          }
                          return (
                            <span
                              className="text-xs font-medium"
                              style={{ color: 'var(--portal-text-muted)' }}
                            >
                              No file yet
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MANAGEMENT VIEW (FULL ROSTER + GOVERNANCE) ── */}
      {isManagement && (
        <div className="space-y-4">
          {/* Search and Filters */}
          <div
            className="p-3.5 border flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
              borderRadius: 'var(--p-radius-md)',
            }}
          >
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--p-text-3)' }} />
              <input
                type="text"
                placeholder="Search by Name, ID, or Title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--p-input-bg)',
                  borderColor: 'var(--p-border-strong)',
                  borderRadius: 'var(--p-radius-sm)',
                  color: 'var(--p-text)',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedSquad}
                onChange={(e) => setSelectedSquad(e.target.value)}
                className="px-2.5 py-1.5 border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--p-input-bg)',
                  borderColor: 'var(--p-border-strong)',
                  borderRadius: 'var(--p-radius-sm)',
                  color: 'var(--p-text)',
                }}
              >
                <option value="all">All Squads</option>
                {groups.map(g => (
                  <option key={g.id} value={g.id}>{g.name.split('&')[0]}</option>
                ))}
              </select>

              <select
                value={selectedRoleFilter}
                onChange={(e) => setSelectedRoleFilter(e.target.value)}
                className="px-2.5 py-1.5 border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--p-input-bg)',
                  borderColor: 'var(--p-border-strong)',
                  borderRadius: 'var(--p-radius-sm)',
                  color: 'var(--p-text)',
                }}
              >
                <option value="all">All Roles</option>
                <option value="intern">Interns</option>
                <option value="member">Specialists</option>
                <option value="group_leader">Squad Leads</option>
                <option value="manager">Managers</option>
                <option value="ceo">CEO</option>
              </select>
            </div>
          </div>

          {/* Members Table (No horizontal scroll, grouped by Role) */}
          <div
            className="border"
            style={{
              backgroundColor: 'var(--p-surface)',
              borderColor: 'var(--p-border)',
              borderRadius: 'var(--p-radius-md)',
              boxShadow: 'var(--p-shadow-sm)',
            }}
          >
            <table className="w-full text-left text-xs border-collapse" style={{ tableLayout: 'fixed', width: '100%' }}>
              <colgroup>
                <col style={{ width: '25%' }} />
                <col style={{ width: '13%' }} />
                <col style={{ width: '16%' }} />
                <col style={{ width: '19%' }} />
                <col style={{ width: '19%' }} />
                <col style={{ width: '8%' }} />
              </colgroup>
              <thead>
                <tr
                  className="text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--p-table-header-bg)',
                    color: 'var(--p-text)',
                  }}
                >
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>Name</th>
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>ID</th>
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b dh-col-squad" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>Squad</th>
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>Offer Letter</th>
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b dh-col-title" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>Experience / Completion</th>
                  <th className="sticky top-0 z-10 py-2.5 px-3 border-b text-right" style={{ backgroundColor: 'var(--p-table-header-bg)', borderColor: 'var(--p-border-strong)' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((member, idx) => {
                  const memberCerts = (certificates || []).filter(c => c.memberId === member.id);
                  const offerLetter = memberCerts.find(c => c.type === 'offer_letter');
                  const expCert = memberCerts.find(c => c.type === 'internship_certificate' || c.type === 'experience_certificate' || c.type === 'completion_certificate');
                  const otherCerts = memberCerts.filter(c => c.id !== offerLetter?.id && c.id !== expCert?.id);
                  const squadObj = groups.find(g => g.id === member.groupId);
                  const currentBucket = getHierarchyBucket(member);
                  const prevBucket = idx > 0 ? getHierarchyBucket(filteredUsers[idx - 1]) : -1;
                  const showTierDivider = currentBucket !== prevBucket;
                  const squadLabel = squadObj?.name.split('&')[0] || member.groupId || 'Executive';

                  return (
                    <React.Fragment key={member.id}>
                      {showTierDivider && (
                        <tr>
                          <td
                            colSpan={6}
                            className="px-3 py-2 text-[13px] font-semibold border-t border-b"
                            style={{
                              backgroundColor: 'var(--p-section-bg)',
                              borderColor: 'var(--p-border-strong)',
                              color: 'var(--p-text)',
                            }}
                          >
                            <span>{HIERARCHY_TIER_LABELS[currentBucket]}</span>
                            <span className="ml-2 font-normal text-xs" style={{ color: 'var(--p-text-3)' }}>
                              {bucketCounts[currentBucket] || 0}
                            </span>
                          </td>
                        </tr>
                      )}
                      <tr className="border-b last:border-b-0 hover:bg-[var(--p-row-hover)] transition-colors" style={{ borderColor: 'var(--p-border)' }}>
                        
                        {/* Name */}
                        <td className="py-3 px-3 align-middle">
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <img
                              src={member.avatarUrl}
                              alt={member.name}
                              className="w-8 h-8 rounded-full object-cover border shrink-0"
                              style={{ borderColor: 'var(--p-border)' }}
                            />
                            <div className="min-w-0">
                              <span className="dh-name-wrap font-medium text-[13px]" style={{ color: 'var(--p-text)' }} title={member.name}>
                                {member.name}
                              </span>
                              <div className="dh-clamp-2 text-xs" style={{ color: 'var(--p-text-3)' }} title={member.title}>
                                {member.title}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* ID */}
                        <td className="py-3 px-3 align-middle">
                          <IdCell value={member.memberId || 'DGH2600001'} />
                        </td>

                        {/* Squad */}
                        <td className="py-3 px-3 align-middle text-xs dh-col-squad" style={{ color: 'var(--p-text-2)' }} title={squadLabel}>
                          <span className="dh-clamp-2">{squadLabel}</span>
                        </td>

                        {/* Offer Letter Column */}
                        <td className="py-3.5 px-4">
                          {offerLetter ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                {/* Lock Toggle */}
                                <button
                                  type="button"
                                  onClick={() => toggleCertificateLock(offerLetter.id, !offerLetter.isLocked)}
                                  className="cursor-pointer hover:underline"
                                  title={offerLetter.isLocked ? 'Click to Release to Member Portal' : 'Click to Lock / Hold Document'}
                                >
                                  <StatusText
                                    label={offerLetter.isLocked ? 'Locked' : 'Released'}
                                    tone={offerLetter.isLocked ? 'locked' : 'active'}
                                  />
                                </button>

                                {/* Visibility Toggle (if locked) */}
                                {offerLetter.isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => toggleCertificateHidden(offerLetter.id, !offerLetter.isHidden)}
                                    className="p-1 rounded cursor-pointer"
                                    style={{ color: offerLetter.isHidden ? 'var(--portal-accent)' : 'var(--portal-text-muted)' }}
                                    aria-label={offerLetter.isHidden ? 'Show pending document' : 'Hide pending document'}
                                    title={offerLetter.isHidden ? 'Currently Hidden (Click to show as Pending)' : 'Visible as Pending (Click to Hide)'}
                                  >
                                    {offerLetter.isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                )}

                                {(() => {
                                  const offerDownloadUrl = getCertificateDownloadUrl(offerLetter.driveUrl);
                                  return offerDownloadUrl ? (
                                    <a
                                      href={offerDownloadUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={`${offerLetter.documentTitle || 'Offer_Letter'}.pdf`}
                                      className="text-xs font-medium hover:underline"
                                      style={{ color: 'var(--portal-accent)' }}
                                    >
                                      PDF
                                    </a>
                                  ) : null;
                                })()}

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditDialog(offerLetter, member)}
                                  className="text-xs font-medium hover:underline cursor-pointer"
                                  style={{ color: 'var(--portal-text-muted)' }}
                                >
                                  Edit
                                </button>
                              </div>
                              <div className="text-xs truncate max-w-[160px]" style={{ color: 'var(--portal-text-secondary)' }} title={offerLetter.documentTitle}>
                                {offerLetter.documentTitle || 'Offer Letter'}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenAddDialog(member, 'offer_letter')}
                              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
                              style={{
                                borderColor: 'var(--portal-border)',
                                borderRadius: 'var(--portal-radius-sm)',
                                color: 'var(--portal-text-secondary)',
                              }}
                            >
                              Upload Offer
                            </button>
                          )}
                        </td>

                        {/* Experience / Completion Certificate Column */}
                        <td className="py-3 px-3 align-middle dh-col-title">
                          {expCert ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                {/* Lock Toggle */}
                                <button
                                  type="button"
                                  onClick={() => toggleCertificateLock(expCert.id, !expCert.isLocked)}
                                  className="cursor-pointer hover:underline"
                                  title={expCert.isLocked ? 'Click to Release to Member Portal' : 'Click to Lock / Hold Document'}
                                >
                                  <StatusText
                                    label={expCert.isLocked ? 'Locked' : 'Released'}
                                    tone={expCert.isLocked ? 'locked' : 'active'}
                                  />
                                </button>

                                {/* Visibility Toggle (if locked) */}
                                {expCert.isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => toggleCertificateHidden(expCert.id, !expCert.isHidden)}
                                    className="p-1 rounded cursor-pointer"
                                    style={{ color: expCert.isHidden ? 'var(--portal-accent)' : 'var(--portal-text-muted)' }}
                                    aria-label={expCert.isHidden ? 'Show pending document' : 'Hide pending document'}
                                    title={expCert.isHidden ? 'Currently Hidden (Click to show as Pending)' : 'Visible as Pending (Click to Hide)'}
                                  >
                                    {expCert.isHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                )}

                                {(() => {
                                  const expDownloadUrl = getCertificateDownloadUrl(expCert.driveUrl);
                                  return expDownloadUrl ? (
                                    <a
                                      href={expDownloadUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={`${expCert.documentTitle || 'Certificate'}.pdf`}
                                      className="text-xs font-medium hover:underline"
                                      style={{ color: 'var(--portal-accent)' }}
                                    >
                                      PDF
                                    </a>
                                  ) : null;
                                })()}

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditDialog(expCert, member)}
                                  className="text-xs font-medium hover:underline cursor-pointer"
                                  style={{ color: 'var(--portal-text-muted)' }}
                                >
                                  Edit
                                </button>
                              </div>
                              <div className="text-xs truncate max-w-[160px]" style={{ color: 'var(--portal-text-secondary)' }} title={expCert.documentTitle}>
                                {expCert.documentTitle || 'Experience Certificate'}
                              </div>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenAddDialog(member, member.roleTier === 'intern' ? 'internship_certificate' : 'experience_certificate')}
                              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
                              style={{
                                borderColor: 'var(--portal-border)',
                                borderRadius: 'var(--portal-radius-sm)',
                                color: 'var(--portal-text-secondary)',
                              }}
                            >
                              Upload Certificate
                            </button>
                          )}
                        </td>

                        {/* Actions & Other Attached Documents */}
                        <td className="py-3.5 px-4 sm:px-6 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {otherCerts.map((extra) => (
                              <button
                                key={extra.id}
                                type="button"
                                onClick={() => handleOpenEditDialog(extra, member)}
                                className="text-xs hover:underline cursor-pointer truncate max-w-[120px]"
                                style={{ color: 'var(--portal-text-muted)' }}
                                title={`Edit ${extra.documentTitle || 'document'}`}
                              >
                                {extra.documentTitle || 'Document'}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => handleOpenAddDialog(member, 'other')}
                              className="px-2.5 py-1 border text-xs font-medium cursor-pointer"
                              style={{
                                backgroundColor: 'var(--portal-surface)',
                                borderColor: 'var(--portal-border)',
                                borderRadius: 'var(--portal-radius-sm)',
                                color: 'var(--portal-text)',
                              }}
                            >
                              Upload More
                            </button>
                          </div>
                        </td>

                      </tr>
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── UNIFIED MANAGER DOCUMENT DIALOG (ADD / EDIT) ── */}
      <PortalModal
        open={Boolean(docDialogMode && docMember)}
        onClose={closeDocDialog}
        labelledBy="cert-doc-dialog-title"
        variant="sheet"
        maxWidthClassName="sm:max-w-[560px]"
        panelClassName="p-5 sm:p-6 max-h-[92dvh] overflow-y-auto space-y-5"
      >
        {docMember && docDialogMode && (
          <>
            <div
              className="flex items-start justify-between gap-4 pb-3 border-b"
              style={{ borderColor: 'var(--portal-border)' }}
            >
              <div className="min-w-0">
                <h3
                  id="cert-doc-dialog-title"
                  className="text-base font-semibold"
                  style={{ color: 'var(--portal-text)' }}
                >
                  {docDialogMode === 'edit' ? 'Edit document' : 'Add document'}
                </h3>
                <p className="text-[13px] mt-0.5 tabular-nums truncate" style={{ color: 'var(--portal-text-muted)' }}>
                  {docMember.name} · {docMember.memberId || 'DGH2600001'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closeDocDialog}
                className="p-1.5 rounded-[8px] cursor-pointer hover:bg-[var(--p-row-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)] shrink-0"
                style={{ color: 'var(--portal-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDocDialogSubmit} className="space-y-4">
              {docAllowMemberPick && docDialogMode === 'add' && (
                <div>
                  <label
                    htmlFor="doc-dialog-member"
                    className="block text-[13px] font-medium mb-1.5"
                    style={{ color: 'var(--portal-text)' }}
                  >
                    Team member
                  </label>
                  <select
                    id="doc-dialog-member"
                    value={docMember.id}
                    onChange={(e) => {
                      const nextMember = (users || []).find((u) => u.id === e.target.value);
                      if (nextMember) {
                        setDocMember(nextMember);
                        setDocTitle(getDefaultTitleForType(docType, nextMember));
                      }
                    }}
                    className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text)',
                    }}
                  >
                    {sortUsersByHierarchy(users || [], pinnedIds).map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.memberId || 'DGH2600001'})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {docDialogMode === 'add' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="doc-dialog-type"
                      className="block text-[13px] font-medium mb-1.5"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Document type
                    </label>
                    <select
                      id="doc-dialog-type"
                      value={docType}
                      onChange={(e) => {
                        const nextType = e.target.value as CertificateType;
                        setDocType(nextType);
                        setDocTitle(getDefaultTitleForType(nextType, docMember));
                      }}
                      className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    >
                      <option value="offer_letter">Offer letter</option>
                      <option value="internship_certificate">Internship certificate</option>
                      <option value="experience_certificate">Experience certificate</option>
                      <option value="appreciation">Letter of appreciation</option>
                      <option value="other">Other document</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="doc-dialog-duration"
                      className="block text-[13px] font-medium mb-1.5"
                      style={{ color: 'var(--portal-text)' }}
                    >
                      Duration
                    </label>
                    <input
                      id="doc-dialog-duration"
                      type="text"
                      value={docDuration}
                      onChange={(e) => setDocDuration(e.target.value)}
                      placeholder="e.g. 6 Months"
                      className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="doc-dialog-name"
                  className="block text-[13px] font-medium mb-1.5"
                  style={{ color: 'var(--portal-text)' }}
                >
                  Document name
                </label>
                <input
                  id="doc-dialog-name"
                  type="text"
                  required
                  value={docTitle}
                  onChange={(e) => {
                    setDocTitle(e.target.value);
                    if (docError) setDocError(null);
                  }}
                  placeholder="e.g. Internship Offer Letter"
                  className="w-full h-10 px-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                  style={{
                    backgroundColor: 'var(--portal-input-bg)',
                    borderColor: 'var(--portal-border)',
                    color: 'var(--portal-text)',
                  }}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium" style={{ color: 'var(--portal-text)' }}>
                    File
                  </span>
                  <div
                    className="inline-flex items-center p-0.5 rounded-full border"
                    role="group"
                    aria-label="Document source"
                    style={{
                      backgroundColor: 'var(--p-surface-subtle)',
                      borderColor: 'var(--portal-border)',
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={docSourceType === 'file'}
                      onClick={() => {
                        setDocSourceType('file');
                        if (docError) setDocError(null);
                      }}
                      className="px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor: docSourceType === 'file' ? 'var(--portal-accent)' : 'transparent',
                        color:
                          docSourceType === 'file'
                            ? 'var(--portal-accent-contrast)'
                            : 'var(--portal-text-secondary)',
                      }}
                    >
                      Upload file
                    </button>
                    <button
                      type="button"
                      aria-pressed={docSourceType === 'url'}
                      onClick={() => {
                        setDocSourceType('url');
                        if (docError) setDocError(null);
                      }}
                      className="px-3 py-1 rounded-full text-xs font-medium cursor-pointer transition-colors"
                      style={{
                        backgroundColor: docSourceType === 'url' ? 'var(--portal-accent)' : 'transparent',
                        color:
                          docSourceType === 'url'
                            ? 'var(--portal-accent-contrast)'
                            : 'var(--portal-text-secondary)',
                      }}
                    >
                      Link
                    </button>
                  </div>
                </div>

                {docSourceType === 'file' ? (
                  <label
                    className="flex flex-col items-center justify-center gap-1 p-4 rounded-[8px] border border-dashed text-center cursor-pointer transition-colors hover:bg-[var(--p-row-hover)]"
                    style={{
                      backgroundColor: 'var(--portal-input-bg)',
                      borderColor: 'var(--portal-border-strong)',
                    }}
                  >
                    <UploadCloud className="w-5 h-5" style={{ color: 'var(--portal-accent)' }} aria-hidden="true" />
                    <span className="text-xs font-medium" style={{ color: 'var(--portal-text)' }}>
                      {docFile
                        ? docFile.name
                        : docDialogMode === 'edit' && docFileUrl
                          ? 'Click to replace existing file'
                          : 'Click to upload a PDF, image, or Word file'}
                    </span>
                    <span className="text-[11px]" style={{ color: 'var(--portal-text-muted)' }}>
                      PDF, PNG, JPG, DOCX
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setDocFile(file);
                        if (docError) setDocError(null);
                      }}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="relative">
                    <Link2
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: 'var(--portal-text-muted)' }}
                      aria-hidden="true"
                    />
                    <input
                      type="url"
                      value={docFileUrl}
                      onChange={(e) => {
                        setDocFileUrl(e.target.value);
                        if (docError) setDocError(null);
                      }}
                      placeholder="https://drive.google.com/file/d/.../view"
                      className="w-full h-10 pl-9 pr-3 rounded-[8px] border text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--portal-accent)]"
                      style={{
                        backgroundColor: 'var(--portal-input-bg)',
                        borderColor: 'var(--portal-border)',
                        color: 'var(--portal-text)',
                      }}
                    />
                  </div>
                )}
              </div>

              <fieldset className="space-y-2">
                <legend className="text-[13px] font-medium mb-1" style={{ color: 'var(--portal-text)' }}>
                  Who can download it
                </legend>
                <div className="space-y-2">
                  {[
                    {
                      value: 'released' as const,
                      label: 'Released: the member can download it',
                    },
                    {
                      value: 'locked' as const,
                      label: 'Locked: only managers can see it',
                    },
                  ].map((option) => {
                    const selected = docVisibility === option.value;
                    return (
                      <label
                        key={option.value}
                        className="flex items-center gap-2.5 px-3 py-2.5 rounded-[8px] border cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected ? 'var(--portal-accent-soft)' : 'var(--portal-input-bg)',
                          borderColor: selected ? 'var(--portal-accent)' : 'var(--portal-border)',
                          color: 'var(--portal-text)',
                        }}
                      >
                        <input
                          type="radio"
                          name="doc-visibility"
                          value={option.value}
                          checked={selected}
                          onChange={() => setDocVisibility(option.value)}
                          className="shrink-0"
                        />
                        <span className="text-xs font-medium">{option.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {docError && (
                <p className="text-xs" role="alert" style={{ color: 'var(--p-status-danger)' }}>
                  {docError}
                </p>
              )}

              <div
                className="flex items-center justify-between gap-3 pt-3 border-t"
                style={{ borderColor: 'var(--portal-border)' }}
              >
                <div>
                  {docDialogMode === 'edit' && editingCert && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => {
                        if (confirm(`Delete "${editingCert.documentTitle || 'this document'}"? This cannot be undone.`)) {
                          deleteCertificate(editingCert.id);
                          closeDocDialog();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-[8px] text-xs font-medium cursor-pointer hover:bg-[var(--p-danger-soft)] disabled:opacity-50"
                      style={{ color: 'var(--p-status-danger)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={closeDocDialog}
                    className="px-4 h-9 rounded-[8px] border text-xs font-medium cursor-pointer hover:bg-[var(--p-row-hover)] disabled:opacity-50"
                    style={{
                      borderColor: 'var(--portal-border)',
                      color: 'var(--portal-text-secondary)',
                      backgroundColor: 'transparent',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 h-9 rounded-[8px] text-xs font-medium cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor: 'var(--portal-accent)',
                      color: 'var(--portal-accent-contrast)',
                    }}
                  >
                    {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                    <span>Save</span>
                  </button>
                </div>
              </div>
            </form>
          </>
        )}
      </PortalModal>

    </div>
  );
};
