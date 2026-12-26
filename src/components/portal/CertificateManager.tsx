import React, { useState, useRef } from 'react';
import { 
  Award, Plus, CheckCircle2, AlertTriangle, ExternalLink, 
  FileText, Search, Check, X, Eye, EyeOff,
  Trash2, Edit3, Lock, Unlock, Download, Link2, Filter,
  UploadCloud, FileCheck, Loader2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { dbService } from '../../lib/dbService';
import { Certificate, CertificateType, User as UserType, GroupId } from '../../types';
import { PageHeader, PortalModal, IdCell, StatusText, EmptyState, HIERARCHY_TIER_LABELS, getHierarchyBucket, sortUsersByHierarchy } from './ui';

interface DocumentUploadEntry {
  id: string;
  type: CertificateType;
  customType: string;
  title: string;
  sourceType: 'file' | 'url';
  file?: File | null;
  fileName?: string;
  fileSize?: string;
  driveUrl: string;
  durationText: string;
  visibility: 'released' | 'locked_visible' | 'locked_hidden';
  notes: string;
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

  // Modals
  const [attachModalOpen, setAttachModalOpen] = useState(false);
  const [editModalCert, setEditModalCert] = useState<Certificate | null>(null);
  const [selectedMemberForAttach, setSelectedMemberForAttach] = useState<UserType | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Multi-Document entries for Attach Modal
  const [docEntries, setDocEntries] = useState<DocumentUploadEntry[]>([]);

  // Form states for Edit Modal
  const [editTitle, setEditTitle] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editDriveUrl, setEditDriveUrl] = useState('');
  const [editVisibility, setEditVisibility] = useState<'released' | 'locked_visible' | 'locked_hidden'>('locked_visible');
  const [editSourceType, setEditSourceType] = useState<'file' | 'url'>('url');
  const [editFile, setEditFile] = useState<File | null>(null);

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-xs text-[var(--text-muted)]">Loading credentials vault...</p>
      </div>
    );
  }

  const isManagement = currentTier === 'ceo' || currentTier === 'manager';

  // Open attach modal for a specific user
  const handleOpenAttachModal = (user: UserType, defaultType: CertificateType = 'offer_letter') => {
    setSelectedMemberForAttach(user);
    
    let defaultTitle = 'Internship Offer Letter';
    if (defaultType === 'offer_letter') {
      defaultTitle = user.roleTier === 'intern' ? 'Internship Offer Letter' : 'Specialist Engagement Offer Letter';
    } else if (defaultType === 'internship_certificate') {
      defaultTitle = 'Certificate of Internship Completion';
    } else if (defaultType === 'experience_certificate') {
      defaultTitle = 'Official Certificate of Experience';
    } else if (defaultType === 'appreciation') {
      defaultTitle = 'Letter of Appreciation & Contribution';
    } else {
      defaultTitle = 'Official Recommendation Letter';
    }

    setDocEntries([
      {
        id: `entry-${Date.now()}-1`,
        type: defaultType,
        customType: defaultType === 'other' ? 'Recommendation Letter' : '',
        title: defaultTitle,
        sourceType: 'file',
        file: null,
        fileName: '',
        fileSize: '',
        driveUrl: '',
        durationText: '45 Days (Remote)',
        visibility: 'locked_visible',
        notes: ''
      }
    ]);
    setAttachModalOpen(true);
  };

  const handleAddEntry = () => {
    setDocEntries(prev => [
      ...prev,
      {
        id: `entry-${Date.now()}-${prev.length + 1}`,
        type: 'experience_certificate',
        customType: '',
        title: 'Official Certificate of Experience',
        sourceType: 'file',
        file: null,
        fileName: '',
        fileSize: '',
        driveUrl: '',
        durationText: '6 Months',
        visibility: 'locked_visible',
        notes: ''
      }
    ]);
  };

  const handleRemoveEntry = (id: string) => {
    if (docEntries.length <= 1) return;
    setDocEntries(prev => prev.filter(e => e.id !== id));
  };

  const handleUpdateEntry = (id: string, updates: Partial<DocumentUploadEntry>) => {
    setDocEntries(prev => prev.map(e => e.id === id ? { ...e, ...updates } : e));
  };

  const handleAttachSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberForAttach) {
      showToast('Please select a member.', 'error');
      return;
    }

    // Validate entries
    for (const entry of docEntries) {
      if (entry.sourceType === 'url' && !entry.driveUrl.trim()) {
        showToast(`Please provide a valid Google Drive or web URL for "${entry.title || 'document'}".`, 'error');
        return;
      }
      if (entry.sourceType === 'file' && !entry.file && !entry.driveUrl.trim()) {
        showToast(`Please select a file to upload for "${entry.title || 'document'}".`, 'error');
        return;
      }
    }

    setIsSubmitting(true);
    let createdCount = 0;

    try {
      for (const entry of docEntries) {
        let finalUrl = entry.driveUrl.trim();

        // If file uploaded, upload to Supabase storage
        if (entry.sourceType === 'file' && entry.file) {
          const docId = `doc-${entry.type === 'offer_letter' ? 'off' : 'cert'}-${Math.random().toString(36).substring(2, 9)}`;
          const uploadedUrl = await dbService.uploadDocument(selectedMemberForAttach.id, docId, entry.file);
          if (uploadedUrl) {
            finalUrl = uploadedUrl;
          }
        }

        const finalTitle = entry.type === 'other' && entry.customType.trim() 
          ? (entry.title.trim() || entry.customType.trim())
          : (entry.title.trim() || 'Official Credential');

        const isLocked = entry.visibility !== 'released';
        const isHidden = entry.visibility === 'locked_hidden';

        attachMemberDriveDocument(selectedMemberForAttach.id, {
          type: entry.type === 'other' && entry.customType.trim() ? entry.customType.trim() : entry.type,
          documentTitle: finalTitle,
          driveUrl: finalUrl,
          isLocked,
          isHidden,
          durationText: entry.durationText.trim() || undefined,
          notes: entry.notes.trim() || undefined
        });
        createdCount++;
      }

      showToast(`Successfully saved and synced ${createdCount} document(s) to cloud.`, 'success');
      setAttachModalOpen(false);
    } catch (err) {
      console.error('Failed to attach document:', err);
      showToast('Error uploading document. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenEditModal = (cert: Certificate) => {
    setEditModalCert(cert);
    setEditTitle(cert.documentTitle || cert.type);
    setEditDuration(cert.durationText || '');
    setEditDriveUrl(cert.driveUrl || '');
    setEditSourceType(cert.driveUrl?.startsWith('data:') || cert.driveUrl?.includes('storage/v1/object/public') ? 'file' : 'url');
    setEditFile(null);

    let vis: 'released' | 'locked_visible' | 'locked_hidden' = 'locked_visible';
    if (!cert.isLocked) {
      vis = 'released';
    } else if (cert.isHidden) {
      vis = 'locked_hidden';
    } else {
      vis = 'locked_visible';
    }
    setEditVisibility(vis);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModalCert) return;

    setIsSubmitting(true);
    try {
      let finalUrl = editDriveUrl.trim();
      if (editSourceType === 'file' && editFile) {
        const uploadedUrl = await dbService.uploadDocument(editModalCert.memberId, editModalCert.id, editFile);
        if (uploadedUrl) {
          finalUrl = uploadedUrl;
        }
      }

      const isLocked = editVisibility !== 'released';
      const isHidden = editVisibility === 'locked_hidden';

      updateCertificateDriveUrl(
        editModalCert.id, 
        finalUrl, 
        editTitle.trim(), 
        isLocked, 
        isHidden
      );

      setEditModalCert(null);
    } catch (err) {
      console.error('Failed to update document:', err);
      showToast('Error updating document.', 'error');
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

  // Member's own documents (for member/intern view)
  const myCertificates = (certificates || []).filter(c => c.memberId === currentUser.id);
  const myReleasedCerts = myCertificates.filter(c => !c.isLocked);
  const myLockedVisibleCerts = myCertificates.filter(c => c.isLocked && !c.isHidden);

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
              onClick={() => handleOpenAttachModal(users[0] || currentUser, 'offer_letter')}
              className="px-3.5 py-2 text-xs font-medium cursor-pointer"
              style={{
                borderRadius: 'var(--portal-radius-sm)',
                backgroundColor: 'var(--portal-accent)',
                color: 'var(--portal-accent-contrast)',
              }}
            >
              Upload / Attach Document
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

            {myReleasedCerts.length === 0 && myLockedVisibleCerts.length === 0 ? (
              <EmptyState
                title="No Credentials Issued Yet"
                description="Once DigiHust Management uploads and releases your official documents, they will appear here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Released Documents */}
                {myReleasedCerts.map((cert) => (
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
                      <div className="flex items-center justify-between">
                        <StatusText label="Released" tone="active" />
                        <span className="text-xs font-mono" style={{ color: 'var(--portal-text-muted)' }}>
                          Issued: {cert.issuedDate}
                        </span>
                      </div>

                      <div>
                        <h4 className="font-semibold text-base mb-1" style={{ color: 'var(--portal-text)' }}>
                          {cert.documentTitle || cert.type.replace('_', ' ')}
                        </h4>
                        <p className="text-xs" style={{ color: 'var(--portal-text-secondary)' }}>
                          Role: {cert.roleTitle} · {cert.durationText || 'Verified Track'}
                        </p>
                      </div>
                    </div>

                    <div
                      className="pt-3 border-t flex flex-wrap items-center justify-between gap-2"
                      style={{ borderColor: 'var(--portal-border)' }}
                    >
                      <IdCell value={cert.id} />
                      {cert.driveUrl ? (
                        <a
                          href={cert.driveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={cert.documentTitle ? `${cert.documentTitle.replace(/\s+/g, '_')}.pdf` : 'DigiHust_Credential.pdf'}
                          className="px-3 py-1.5 text-xs font-medium cursor-pointer"
                          style={{
                            borderRadius: 'var(--portal-radius-sm)',
                            backgroundColor: 'var(--portal-accent)',
                            color: 'var(--portal-accent-contrast)',
                          }}
                        >
                          Download PDF
                        </a>
                      ) : (
                        <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>Ready for download</span>
                      )}
                    </div>
                  </div>
                ))}

                {/* Locked / Visible Documents */}
                {myLockedVisibleCerts.map((cert) => (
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
                      <div className="flex items-center justify-between">
                        <StatusText label="Locked" tone="locked" />
                        <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                          Pending Release
                        </span>
                      </div>

                      <div>
                        <h4 className="font-semibold text-base mb-1" style={{ color: 'var(--portal-text)' }}>
                          {cert.documentTitle || 'Credential Document'}
                        </h4>
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--portal-text-muted)' }}>
                          This official document has been prepared by DigiHust Management and will unlock once executive review is complete.
                        </p>
                      </div>
                    </div>

                    <div
                      className="pt-3 border-t text-xs"
                      style={{ borderColor: 'var(--portal-border)', color: 'var(--portal-text-muted)' }}
                    >
                      Download link will activate upon release by CEO.
                    </div>
                  </div>
                ))}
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

                                {offerLetter.driveUrl && (
                                  <a
                                    href={offerLetter.driveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={`${offerLetter.documentTitle || 'Offer_Letter'}.pdf`}
                                    className="text-xs font-medium hover:underline"
                                    style={{ color: 'var(--portal-accent)' }}
                                  >
                                    PDF
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(offerLetter)}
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
                              onClick={() => handleOpenAttachModal(member, 'offer_letter')}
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

                                {expCert.driveUrl && (
                                  <a
                                    href={expCert.driveUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={`${expCert.documentTitle || 'Certificate'}.pdf`}
                                    className="text-xs font-medium hover:underline"
                                    style={{ color: 'var(--portal-accent)' }}
                                  >
                                    PDF
                                  </a>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(expCert)}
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
                              onClick={() => handleOpenAttachModal(member, member.roleTier === 'intern' ? 'internship_certificate' : 'experience_certificate')}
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
                          <div className="flex items-center justify-end gap-2">
                            {otherCerts.length > 0 && (
                              <span className="text-xs" style={{ color: 'var(--portal-text-muted)' }}>
                                +{otherCerts.length} more
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenAttachModal(member, 'other')}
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

      {/* ── MODAL: UPLOAD & ATTACH DOCUMENTS (MULTI-DOCUMENT, DIRECT FILE & DRIVE LINK) ── */}
      <PortalModal
        open={Boolean(attachModalOpen && selectedMemberForAttach)}
        onClose={() => setAttachModalOpen(false)}
        labelledBy="cert-attach-modal-title"
        maxWidthClassName="max-w-3xl"
        panelClassName="p-5 sm:p-7 max-h-[92vh] flex flex-col justify-between space-y-4 overflow-y-auto"
      >
        {selectedMemberForAttach && (
          <>
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)] flex-shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 rounded-xl bg-[var(--brand-teal-subtle)] text-[var(--brand-teal)] border border-[var(--border-subtle)]">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="cert-attach-modal-title" className="font-display font-black text-base sm:text-lg text-[var(--text-heading)]">
                    Upload & Attach Member Documents
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Upload PDF files directly or paste Google Drive links. Set release & visibility status.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setAttachModalOpen(false)}
                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Target Member Profile Banner */}
            <div className="p-3 sm:p-4 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center space-x-3">
                <img
                  src={selectedMemberForAttach.avatarUrl}
                  alt={selectedMemberForAttach.name}
                  className="w-9 h-9 rounded-full object-cover border border-[var(--border-subtle)]"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs sm:text-sm text-[var(--text-heading)]">{selectedMemberForAttach.name}</span>
                    <span className="font-mono text-[10px] font-bold text-[var(--brand-teal)] px-2 py-0.5 rounded-md bg-[var(--brand-teal-subtle)] border border-[var(--border-subtle)]">
                      {selectedMemberForAttach.memberId || 'DGH2600001'}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {selectedMemberForAttach.title} · <span className="uppercase font-bold text-[var(--brand-teal)]">{selectedMemberForAttach.roleTier || selectedMemberForAttach.role}</span>
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[var(--text-muted)] hidden sm:inline">
                {docEntries.length} {docEntries.length === 1 ? 'document' : 'documents'} in queue
              </span>
            </div>

            {/* Scrollable Document Entries Form */}
            <form onSubmit={handleAttachSubmit} className="flex flex-col flex-1 overflow-hidden space-y-4">
              <div className="overflow-y-auto pr-1 sm:pr-2 space-y-4 max-h-[calc(92vh-280px)]">
                {docEntries.map((entry, index) => (
                  <div
                    key={entry.id}
                    className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] space-y-3.5 relative transition-all"
                  >
                    {/* Entry Header */}
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--brand-teal)] text-white text-[10px] font-black flex items-center justify-center">
                          {index + 1}
                        </span>
                        <span className="font-bold text-xs text-[var(--text-heading)]">
                          Document #{index + 1}
                        </span>
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--brand-teal-subtle)] text-[var(--brand-teal)]">
                          {entry.type === 'other' ? (entry.customType || 'Others') : entry.type.replace('_', ' ')}
                        </span>
                      </div>

                      {docEntries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveEntry(entry.id)}
                          className="px-2 py-1 rounded-lg text-[var(--p-status-danger)] hover:bg-[var(--p-danger-soft)] text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Remove</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Document Category Dropdown */}
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                          Document Category *
                        </label>
                        <select
                          value={entry.type}
                          onChange={(e) => {
                            const newType = e.target.value as CertificateType;
                            let autoTitle = entry.title;
                            if (newType === 'offer_letter') {
                              autoTitle = selectedMemberForAttach.roleTier === 'intern' ? 'Internship Offer Letter' : 'Specialist Offer Letter';
                            } else if (newType === 'internship_certificate') {
                              autoTitle = 'Certificate of Internship Completion';
                            } else if (newType === 'experience_certificate') {
                              autoTitle = 'Official Certificate of Experience';
                            } else if (newType === 'appreciation') {
                              autoTitle = 'Letter of Appreciation & Contribution';
                            } else if (newType === 'other') {
                              autoTitle = entry.customType ? `${entry.customType} | DigiHust` : 'Official Verified Document';
                            }
                            handleUpdateEntry(entry.id, { 
                              type: newType, 
                              title: autoTitle,
                              customType: newType === 'other' ? (entry.customType || '') : '' 
                            });
                          }}
                          className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] font-semibold focus:border-[var(--brand-teal)] focus:outline-none"
                        >
                          <option value="offer_letter">Offer Letter</option>
                          <option value="internship_certificate">Internship Completion Certificate</option>
                          <option value="experience_certificate">Experience Certificate</option>
                          <option value="appreciation">Letter of Appreciation</option>
                          <option value="other">Others (Specify Custom Category)</option>
                        </select>
                      </div>

                      {/* Custom Category Input (Revealed when type is 'other') */}
                      {entry.type === 'other' ? (
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--p-info)] mb-1">
                            Mention Others Category *
                          </label>
                          <input
                            type="text"
                            required
                            value={entry.customType}
                            onChange={(e) => {
                              const val = e.target.value;
                              handleUpdateEntry(entry.id, { 
                                customType: val,
                                title: val ? `${val} | DigiHust` : entry.title 
                              });
                            }}
                            placeholder="e.g. Recommendation Letter, Diploma..."
                            className="w-full bg-[var(--bg-surface)] border-2 border-[var(--p-info-border)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)] focus:border-[var(--portal-accent)] focus:outline-none"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                            Duration / Track Period
                          </label>
                          <input
                            type="text"
                            value={entry.durationText}
                            onChange={(e) => handleUpdateEntry(entry.id, { durationText: e.target.value })}
                            placeholder="e.g. 45 Days (Remote), 6 Months"
                            className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                          />
                        </div>
                      )}
                    </div>

                    {/* Document Title */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                        Document Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={entry.title}
                        onChange={(e) => handleUpdateEntry(entry.id, { title: e.target.value })}
                        placeholder="e.g. DigiHust Internship Offer Letter"
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-heading)]"
                      />
                    </div>

                    {/* Input Method Toggle (Option C: File Upload vs Google Drive URL) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Document Source *
                        </label>
                        <div className="flex items-center space-x-1 bg-[var(--bg-surface)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
                          <button
                            type="button"
                            onClick={() => handleUpdateEntry(entry.id, { sourceType: 'file' })}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
                              entry.sourceType === 'file' 
                                ? 'bg-[var(--brand-teal)] text-white shadow-sm' 
                                : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'
                            }`}
                          >
                            Upload File (PDF)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateEntry(entry.id, { sourceType: 'url' })}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition-all ${
                              entry.sourceType === 'url' 
                                ? 'bg-[var(--brand-teal)] text-white shadow-sm' 
                                : 'text-[var(--text-muted)] hover:text-[var(--text-heading)]'
                            }`}
                          >
                            Google Drive / Web URL
                          </button>
                        </div>
                      </div>

                      {entry.sourceType === 'file' ? (
                        <div className="p-3 rounded-xl border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] bg-[var(--bg-surface)] transition-all">
                          <label className="flex flex-col items-center justify-center cursor-pointer space-y-1">
                            <UploadCloud className="w-6 h-6 text-[var(--brand-teal)]" />
                            <span className="text-xs font-bold text-[var(--text-heading)]">
                              {entry.fileName ? entry.fileName : 'Click to select PDF or image file'}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {entry.fileSize ? `Size: ${entry.fileSize}` : 'Supported: PDF, JPG, PNG (Max 25MB)'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const sizeKb = (file.size / 1024).toFixed(1);
                                  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
                                  handleUpdateEntry(entry.id, {
                                    file,
                                    fileName: file.name,
                                    fileSize: file.size > 1024 * 1024 ? `${sizeMb} MB` : `${sizeKb} KB`
                                  });
                                }
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                      ) : (
                        <div className="relative">
                          <Link2 className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-2.5" />
                          <input
                            type="url"
                            required={entry.sourceType === 'url'}
                            value={entry.driveUrl}
                            onChange={(e) => handleUpdateEntry(entry.id, { driveUrl: e.target.value })}
                            placeholder="https://drive.google.com/file/d/.../view"
                            className="w-full pl-9 pr-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl text-xs text-[var(--text-heading)] focus:border-[var(--brand-teal)] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>

                    {/* Visibility & Lock Status Selector (Option C: 3 States) */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                        Document Release & Visibility Status (CEO Control)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {/* 1. Released */}
                        <div
                          onClick={() => handleUpdateEntry(entry.id, { visibility: 'released' })}
                          className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                            entry.visibility === 'released'
                              ? 'bg-[var(--p-success-soft)] border-[var(--p-success-border)] text-[var(--p-status-active)] shadow-sm'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          <div className="flex items-center space-x-1.5 font-bold text-xs mb-0.5">
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Release to Portal</span>
                          </div>
                          <p className="text-[10px] leading-tight">Unlocked & immediately downloadable on member portal.</p>
                        </div>

                        {/* 2. Locked & Visible */}
                        <div
                          onClick={() => handleUpdateEntry(entry.id, { visibility: 'locked_visible' })}
                          className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                            entry.visibility === 'locked_visible'
                              ? 'bg-[var(--p-warning-soft)] border-[var(--p-warning-border)] text-[var(--p-status-locked)] shadow-sm'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          <div className="flex items-center space-x-1.5 font-bold text-xs mb-0.5">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Hold as Locked</span>
                          </div>
                          <p className="text-[10px] leading-tight">Member sees "Pending Executive Review" badge (cannot download).</p>
                        </div>

                        {/* 3. Completely Hidden */}
                        <div
                          onClick={() => handleUpdateEntry(entry.id, { visibility: 'locked_hidden' })}
                          className={`p-3 rounded-xl border transition-colors cursor-pointer ${
                            entry.visibility === 'locked_hidden'
                              ? 'bg-[var(--p-info-soft)] border-[var(--p-info-border)] text-[var(--p-info)] shadow-sm'
                              : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          <div className="flex items-center space-x-1.5 font-bold text-xs mb-0.5">
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Completely Hidden</span>
                          </div>
                          <p className="text-[10px] leading-tight">100% invisible to member until CEO chooses to release.</p>
                        </div>
                      </div>
                    </div>

                  </div>
                ))}

                {/* Add Another Document Button */}
                <button
                  type="button"
                  onClick={handleAddEntry}
                  className="w-full py-3 rounded-2xl border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] text-[var(--text-heading)] hover:text-[var(--brand-teal)] bg-[var(--bg-surface)] text-xs font-bold flex items-center justify-center space-x-2 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-[var(--brand-teal)]" />
                  <span>+ Add Another Document for {selectedMemberForAttach.name}</span>
                </button>
              </div>

              {/* Modal Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)] flex-shrink-0">
                <div className="text-[11px] text-[var(--text-muted)]">
                  Total: <strong className="text-[var(--text-heading)]">{docEntries.length}</strong> credential(s) queued
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setAttachModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-heading)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center space-x-2 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Uploading & Syncing...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        <span>Attach & Save {docEntries.length} Document(s)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

            </form>
          </>
        )}
      </PortalModal>

      {/* ── MODAL: EDIT DOCUMENT (TITLE, FILE REPLACEMENT, VISIBILITY) ── */}
      <PortalModal
        open={Boolean(editModalCert)}
        onClose={() => setEditModalCert(null)}
        labelledBy="cert-edit-modal-title"
        maxWidthClassName="max-w-md"
        panelClassName="p-6 sm:p-8 space-y-4"
      >
        {editModalCert && (
          <>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <h3 id="cert-edit-modal-title" className="font-bold text-base text-[var(--text-heading)] flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[var(--brand-teal)]" />
                <span>Edit Document / Status</span>
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setEditModalCert(null)}
                className="p-1 rounded-xl text-[var(--text-muted)] hover:text-[var(--text-heading)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Recipient
                </label>
                <div className="font-bold text-sm text-[var(--text-heading)]">
                  {editModalCert.memberName} ({editModalCert.memberDghId})
                </div>
              </div>

              <div>
                <label className="block font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-[var(--text-heading)]"
                />
              </div>

              {/* Source Type Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Document Source
                  </label>
                  <div className="flex items-center space-x-1 bg-[var(--bg-page)] p-0.5 rounded-lg border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setEditSourceType('file')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        editSourceType === 'file' ? 'bg-[var(--brand-teal)] text-white' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditSourceType('url')}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        editSourceType === 'url' ? 'bg-[var(--brand-teal)] text-white' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Web / Drive URL
                    </button>
                  </div>
                </div>

                {editSourceType === 'file' ? (
                  <div className="p-3 rounded-xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] text-center">
                    <label className="cursor-pointer space-y-1 block">
                      <UploadCloud className="w-5 h-5 text-[var(--brand-teal)] mx-auto" />
                      <span className="text-[11px] font-bold text-[var(--text-heading)] block">
                        {editFile ? editFile.name : 'Click to replace document file'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                        onChange={(e) => e.target.files?.[0] && setEditFile(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
                  </div>
                ) : (
                  <input
                    type="url"
                    value={editDriveUrl}
                    onChange={(e) => setEditDriveUrl(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-[var(--text-heading)]"
                  />
                )}
              </div>

              {/* Status Selector */}
              <div>
                <label className="block font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Status & Member Visibility
                </label>
                <select
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value as any)}
                  className="w-full bg-[var(--bg-page)] border border-[var(--border-subtle)] rounded-xl px-3.5 py-2 text-[var(--text-heading)] font-semibold"
                >
                  <option value="released">🔓 Released (Downloadable by Member)</option>
                  <option value="locked_visible">🔒 Locked (Visible as Pending Review)</option>
                  <option value="locked_hidden">👁️‍🗨️ Completely Hidden from Member</option>
                </select>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    deleteCertificate(editModalCert.id);
                    setEditModalCert(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-[var(--p-danger-soft)] text-[var(--p-status-danger)] font-bold hover:opacity-85 text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>

                <div className="flex space-x-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setEditModalCert(null)}
                    className="px-4 py-2 rounded-xl font-semibold text-[var(--text-muted)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2 rounded-xl bg-[var(--brand-teal)] text-white font-bold cursor-pointer flex items-center gap-1.5"
                  >
                    {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                    <span>Save Changes</span>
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
