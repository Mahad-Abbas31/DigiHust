import React, { useState } from 'react';
import { Upload, FileSpreadsheet, Check, AlertCircle, RefreshCw, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { User, UserRoleTier, GroupId } from '../../types';
import { validateMemberEmail } from '../../lib/memberEmail';
import { BulkCreateMemberRowResult } from '../../lib/adminMemberService';
import { PortalModal } from './ui';

interface BulkImportModalProps {
  onClose: () => void;
  onSuccess?: (count: number) => void;
}

interface ParsedRow {
  name: string;
  email: string;
  role: string;
  squad: string;
  title: string;
  hourlyRate?: number;
  joinYear?: number;
  isValid: boolean;
  error?: string;
}

export const BulkImportModal: React.FC<BulkImportModalProps> = ({ onClose, onSuccess }) => {
  const { bulkImportMembers, users, showToast } = useApp();
  const [step, setStep] = useState<'upload' | 'preview' | 'result'>('upload');
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSummary, setImportSummary] = useState<{
    createdCount: number;
    skippedCount: number;
    results: BulkCreateMemberRowResult[];
  } | null>(null);

  const sampleCsv = `Name,Email,Role,Squad,Title,Rate
Kashif Mehmood,kashif.m@digihust.com,freelancer,tech,Full Stack React Engineer,30
Hina Shah,hina.s@digihust.com,freelancer,creative,Senior 3D Motion Designer,35
Omer Tariq,omer.t@digihust.com,freelancer,data,BI & Python Automation Specialist,32
Zainab Bibi,zainab.b@digihust.com,freelancer,growth,Technical SEO & Funnel Closer,28`;

  const handleDownloadTemplate = () => {
    const blob = new Blob([sampleCsv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'DigiHust_Member_Import_Template.csv';
    a.click();
  };

  const handleParseData = (content: string) => {
    const lines = content.trim().split('\n').filter((l) => l.trim().length > 0);
    if (lines.length <= 1) {
      showToast('The provided file has no data rows.', 'warning');
      return;
    }

    const rows: ParsedRow[] = [];
    const existingEmails = new Set(users.map((u) => (u.email || '').trim().toLowerCase()));
    const seenBatchEmails = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
      const name = cols[0] || '';
      const rawEmail = cols[1] || '';
      const role = cols[2] || 'freelancer';
      const squad = cols[3] || 'tech';
      const title = cols[4] || 'Domain Specialist';
      const rate = Number(cols[5]) || 25;

      const emailCheck = validateMemberEmail(rawEmail);
      const cleanEmail = emailCheck.email;
      let isValid = true;
      let error = '';

      if (!name || name.trim().length < 2) {
        isValid = false;
        error = 'Missing or invalid full name';
      } else if (!emailCheck.valid) {
        isValid = false;
        error = emailCheck.error || 'Invalid email format';
      } else if (existingEmails.has(cleanEmail)) {
        isValid = false;
        error = 'Email already exists in system';
      } else if (seenBatchEmails.has(cleanEmail)) {
        isValid = false;
        error = 'Duplicate email in CSV batch';
      } else {
        seenBatchEmails.add(cleanEmail);
      }

      rows.push({
        name,
        email: cleanEmail || rawEmail,
        role,
        squad,
        title,
        hourlyRate: rate,
        joinYear: new Date().getFullYear(),
        isValid,
        error,
      });
    }

    setParsedRows(rows);
    setImportError('');
    setImportSummary(null);
    setStep('preview');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      handleParseData(text);
    };
    reader.readAsText(file);
  };

  const handleCommitImport = async () => {
    if (isImporting || parsedRows.length === 0) return;
    setIsImporting(true);
    setImportError('');

    const payload: Partial<User>[] = parsedRows.map((r) => ({
      name: r.name,
      email: r.email,
      role:
        r.role === 'group_leader'
          ? 'group_leader'
          : r.role === 'intern'
          ? 'intern'
          : r.role === 'management'
          ? 'management'
          : 'freelancer',
      roleTier: (r.role === 'group_leader'
        ? 'group_leader'
        : r.role === 'intern'
        ? 'intern'
        : r.role === 'management'
        ? 'manager'
        : 'member') as UserRoleTier,
      groupId: (r.squad as GroupId) || 'tech',
      title: r.title,
      hourlyRate: r.hourlyRate || 25,
      joinYear: r.joinYear || new Date().getFullYear(),
    }));

    try {
      const result = await bulkImportMembers(payload);
      if (result.error) {
        setImportError(result.error);
        showToast(result.error, 'error', 'Import Failed');
        return;
      }

      setImportSummary({
        createdCount: result.count,
        skippedCount: result.skippedCount,
        results: result.results,
      });
      setStep('result');

      if (result.count > 0) {
        showToast(
          `Invited ${result.count} member(s)${result.skippedCount > 0 ? `, skipped ${result.skippedCount}` : ''}.`,
          'success',
          'Import Complete'
        );
        if (onSuccess) onSuccess(result.count);
      } else {
        showToast('No new members were created; review skipped rows.', 'warning', 'Import Finished');
      }
    } finally {
      setIsImporting(false);
    }
  };

  const validCount = parsedRows.filter((r) => r.isValid).length;
  const invalidCount = parsedRows.filter((r) => !r.isValid).length;

  return (
    <PortalModal
      open
      onClose={onClose}
      labelledBy="bulk-import-modal-title"
      maxWidthClassName="max-w-2xl"
      panelClassName="p-6 sm:p-8 max-h-[90vh] flex flex-col justify-between"
    >
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center space-x-2">
            <FileSpreadsheet className="w-5 h-5 text-[var(--brand-teal)]" />
            <h3
              id="bulk-import-modal-title"
              className="font-display font-extrabold text-xl text-[var(--text-heading)]"
            >
              Bulk Invite Members from CSV
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-heading)]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
          <p className="text-xs text-[var(--text-body)] mb-6">
            Upload your staff roster with valid emails. Valid rows receive an email invitation link to verify their address and set a password; invalid or duplicate rows are skipped with reasons.
          </p>
        </div>

        {step === 'upload' && (
          <div className="space-y-4 my-auto py-4">
            <div className="border-2 border-dashed border-[var(--border-subtle)] hover:border-[var(--brand-teal)] rounded-3xl p-8 text-center transition-all bg-[var(--bg-page)]">
              <Upload className="w-10 h-10 text-[var(--brand-teal)] mx-auto mb-3 opacity-80" />
              <p className="text-xs font-bold text-[var(--text-heading)] mb-1">Upload CSV file (.csv, .txt)</p>
              <p className="text-[11px] text-[var(--text-muted)] mb-4">
                Drag and drop your spreadsheet or click to browse
              </p>
              <input
                type="file"
                accept=".csv, .txt"
                onChange={handleFileUpload}
                className="hidden"
                id="file-upload-input"
              />
              <label
                htmlFor="file-upload-input"
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md cursor-pointer transition-all"
              >
                <span>Select File</span>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                onClick={handleDownloadTemplate}
                className="text-xs text-[var(--brand-teal)] hover:underline font-bold cursor-pointer"
              >
                Download Sample CSV Template
              </button>
              <button
                onClick={() => handleParseData(sampleCsv)}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-heading)] font-semibold cursor-pointer"
              >
                Use Demo Sample Data →
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4 my-auto py-2 flex-1 overflow-hidden flex flex-col">
            {importError && (
              <div className="p-3 rounded-2xl bg-[var(--p-danger-soft)] border border-[var(--p-danger-border)] text-[var(--p-status-danger)] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs">
              <div className="flex items-center space-x-4">
                <span className="font-bold text-[var(--p-status-active)] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {validCount} Valid Rows
                </span>
                {invalidCount > 0 && (
                  <span className="font-bold text-[var(--p-status-danger)] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {invalidCount} Will Be Skipped
                  </span>
                )}
              </div>
              <span className="text-[10px] text-[var(--text-muted)]">Automatic DGH Sequence</span>
            </div>

            <div className="flex-1 overflow-y-auto max-h-60 space-y-1.5 border border-[var(--border-subtle)] rounded-2xl p-2 bg-[var(--bg-page)]">
              {parsedRows.map((row, i) => (
                <div
                  key={i}
                  className={`p-2.5 rounded-xl text-xs border flex items-center justify-between gap-2 ${
                    row.isValid
                      ? 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-heading)]'
                      : 'bg-[var(--p-danger-soft)] border-[var(--p-danger-border)] text-[var(--p-status-danger)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">#{i + 1}</span>
                    <span className="font-bold">{row.name || '(unnamed)'}</span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate">{row.email || '(no email)'}</span>
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)]">{row.squad}</span>
                  </div>
                  <div className="flex-shrink-0">
                    {row.isValid ? (
                      <span className="text-[10px] font-bold text-[var(--p-status-active)]">Valid</span>
                    ) : (
                      <span className="text-[10px] font-bold text-[var(--p-status-danger)]">{row.error}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 'result' && importSummary && (
          <div className="space-y-4 my-auto py-2 flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-[var(--bg-page)] border border-[var(--border-subtle)] text-xs">
              <div className="flex items-center space-x-4">
                <span className="font-bold text-[var(--p-status-active)] flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {importSummary.createdCount} Invited
                </span>
                <span className="font-bold text-[var(--p-status-locked)] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" /> {importSummary.skippedCount} Skipped
                </span>
              </div>
              <span className="text-[10px] text-[var(--text-muted)]">Server Import Report</span>
            </div>

            <div className="flex-1 overflow-y-auto max-h-60 space-y-1.5 border border-[var(--border-subtle)] rounded-2xl p-2 bg-[var(--bg-page)]">
              {importSummary.results.map((item) => (
                <div
                  key={item.index}
                  className={`p-2.5 rounded-xl text-xs border flex items-center justify-between gap-2 ${
                    item.status === 'created'
                      ? 'bg-[var(--p-success-soft)] border-[var(--p-success-border)] text-[var(--p-status-active)]'
                      : 'bg-[var(--p-danger-soft)] border-[var(--p-danger-border)] text-[var(--p-status-danger)]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">#{item.index + 1}</span>
                    <span className="font-bold text-[var(--text-heading)]">{item.name || '(unnamed)'}</span>
                    <span className="text-[11px] text-[var(--text-muted)] truncate">{item.email || '(no email)'}</span>
                  </div>
                  <span className="text-[10px] font-bold flex-shrink-0">
                    {item.status === 'created'
                      ? `Invited (${item.user?.memberId || 'OK'})`
                      : item.reason || 'Skipped'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-[var(--border-subtle)] mt-4">
          {step === 'preview' ? (
            <button
              onClick={() => setStep('upload')}
              disabled={isImporting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
            >
              ← Back to Upload
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center space-x-2">
            {step === 'result' ? (
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                Done
              </button>
            ) : (
              <>
                <button
                  onClick={onClose}
                  disabled={isImporting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                {step === 'preview' && (
                  <button
                    onClick={handleCommitImport}
                    disabled={validCount === 0 || isImporting}
                    className="px-6 py-2.5 rounded-xl bg-[var(--brand-teal)] hover:bg-[var(--brand-teal-hover)] text-white text-xs font-bold shadow-md transition-all cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
                  >
                    {isImporting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    <span>{isImporting ? 'Sending Invites...' : `Send ${validCount} Invite${validCount === 1 ? '' : 's'}`}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
    </PortalModal>
  );
};
