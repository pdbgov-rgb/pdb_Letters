import React from 'react';
import {
  ArrowRight,
  Camera,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Settings,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ConnectedSheetConfig,
  DraftLetterRecord,
  SheetRowRecord,
} from '../types';
import { computeNextSerialNo } from '../lib/googleSheets';

interface DashboardViewProps {
  connectedSheet: ConnectedSheetConfig | null;
  sheetRows: SheetRowRecord[];
  isLoadingSheet: boolean;
  history: DraftLetterRecord[];
  onScanNew: () => void;
  onUploadDocument: () => void;
  onOpenRegister: () => void;
  onOpenSettings: () => void;
  onResumeDraft: (draft: DraftLetterRecord) => void;
  onDeleteHistoryItem: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  connectedSheet,
  sheetRows,
  isLoadingSheet,
  history,
  onScanNew,
  onUploadDocument,
  onOpenRegister,
  onOpenSettings,
  onResumeDraft,
  onDeleteHistoryItem,
}) => {
  const nextSerial = computeNextSerialNo(sheetRows);
  const now = new Date();
  const currentMonthYear = `${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const thisMonthCount = sheetRows.filter((r) =>
    (r.receivedDate || r.letterDate).endsWith(currentMonthYear)
  ).length;

  const recentDrafts = history.slice(0, 8);

  return (
    <div className="space-y-6 pb-8">
      {/* Primary Hero Action Card */}
      <section className="rounded-2xl border border-[#DFE4E0] bg-white p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <p className="text-xs font-medium text-[#9E7B33]">
              Palmyrah Development Board · Registry Office
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-[#18201D] [text-wrap:balance] sm:text-3xl">
              Incoming Letter Register
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#52605A]">
              Scan incoming official letters in Sinhala, Tamil, English, or any language. Review
              extracted dates, stamps, and full translations before recording them in Google Sheets.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onScanNew}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#144233] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] whitespace-nowrap cursor-pointer"
            >
              <Camera className="h-4 w-4 shrink-0" />
              Scan New Letter
            </button>
            <button
              type="button"
              onClick={onUploadDocument}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#DFE4E0] bg-white px-5 py-3 text-sm font-semibold text-[#18201D] transition-colors hover:bg-[#F6F7F4] whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-4 w-4 shrink-0" />
              Upload Document
            </button>
          </div>
        </div>

        {/* Live Google Sheets Stats Strip */}
        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[#DFE4E0] pt-5 sm:grid-cols-3">
          <div>
            <p className="text-xs text-[#52605A]">Registered Letters</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#18201D]">
              {!connectedSheet ? '—' : isLoadingSheet && sheetRows.length === 0 ? '...' : sheetRows.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52605A]">Next Serial No</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#144233]">
              {!connectedSheet ? '001' : nextSerial}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-[#52605A]">Received This Month</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#18201D]">
              {!connectedSheet ? '—' : thisMonthCount}
            </p>
          </div>
        </div>
      </section>

      {/* Connect Sheet Prompt when none selected */}
      {!connectedSheet && (
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E5C98E] bg-[#FCF7EC] p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-sm font-semibold text-[#5C410D]">
              Connect your Google Sheet register
            </h2>
            <p className="mt-0.5 text-xs text-[#6E5015]">
              Create a new PDB Incoming Letter Register sheet or link your existing spreadsheet in
              Settings before saving scanned letters.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl bg-[#9E7B33] px-4 text-xs font-semibold text-white hover:bg-[#826427] whitespace-nowrap cursor-pointer"
          >
            Set Up Google Sheet
          </button>
        </section>
      )}

      {/* 3 Secondary Workflow Tiles (completes the 5 main dashboard actions) */}
      <section className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={onOpenRegister}
          className="group flex flex-col justify-between rounded-2xl border border-[#DFE4E0] bg-white p-5 text-left transition-colors hover:border-[#144233] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <FileText className="h-5 w-5 text-[#144233]" />
            <ArrowRight className="h-4 w-4 text-[#52605A] transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-4">
            <h2 className="text-sm font-semibold text-[#18201D]">Letter Register</h2>
            <p className="mt-1 text-xs text-[#52605A]">
              Browse, search, verify, or remove registered correspondence.
            </p>
          </div>
        </button>

        {connectedSheet ? (
          <a
            href={connectedSheet.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between rounded-2xl border border-[#DFE4E0] bg-white p-5 text-left transition-colors hover:border-[#144233]"
          >
            <div className="flex items-center justify-between">
              <FileSpreadsheet className="h-5 w-5 text-[#144233]" />
              <ExternalLink className="h-4 w-4 text-[#52605A]" />
            </div>
            <div className="mt-4">
              <h2 className="text-sm font-semibold text-[#18201D]">Google Sheets</h2>
              <p className="mt-1 truncate text-xs text-[#52605A]">{connectedSheet.title}</p>
            </div>
          </a>
        ) : (
          <button
            type="button"
            onClick={onOpenSettings}
            className="group flex flex-col justify-between rounded-2xl border border-[#DFE4E0] bg-white p-5 text-left transition-colors hover:border-[#144233] cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <FileSpreadsheet className="h-5 w-5 text-[#144233]" />
              <ArrowRight className="h-4 w-4 text-[#52605A] transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="mt-4">
              <h2 className="text-sm font-semibold text-[#18201D]">Google Sheets</h2>
              <p className="mt-1 text-xs text-[#52605A]">Create or connect your register sheet.</p>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSettings}
          className="group flex flex-col justify-between rounded-2xl border border-[#DFE4E0] bg-white p-5 text-left transition-colors hover:border-[#144233] cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <Settings className="h-5 w-5 text-[#144233]" />
            <ArrowRight className="h-4 w-4 text-[#52605A] transition-transform group-hover:translate-x-0.5" />
          </div>
          <div className="mt-4">
            <h2 className="text-sm font-semibold text-[#18201D]">Settings</h2>
            <p className="mt-1 text-xs text-[#52605A]">
              Translation language, Google account, and phone install guide.
            </p>
          </div>
        </button>
      </section>

      {/* Local Scanning & Registration History */}
      <section className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[#18201D]">Recent Scanning History</h2>
          <span className="text-xs text-[#52605A] tabular-nums">{recentDrafts.length} items</span>
        </div>

        {recentDrafts.length === 0 ? (
          <p className="mt-4 border-t border-[#DFE4E0] pt-4 text-xs text-[#52605A]">
            Your scanned drafts and confirmed registrations on this device will appear here so you
            can resume an unconfirmed review anytime.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#DFE4E0] border-t border-[#DFE4E0]">
            {recentDrafts.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div
                  onClick={() => item.status === 'draft' && onResumeDraft(item)}
                  className={`min-w-0 flex-1 ${item.status === 'draft' ? 'cursor-pointer' : ''}`}
                >
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#52605A]">
                    <span
                      className={
                        item.status === 'registered'
                          ? 'font-semibold text-[#144233]'
                          : 'font-semibold text-[#9E7B33]'
                      }
                    >
                      {item.status === 'registered' ? 'Registered' : 'Pending Review'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">No. {item.serialNo || '—'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.detectedLanguage || 'Auto'}</span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-medium text-[#18201D]">
                    {item.subject || item.from || 'Untitled scan'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {item.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => onResumeDraft(item)}
                      className="min-h-[36px] rounded-lg border border-[#144233] bg-white px-3 text-xs font-semibold text-[#144233] hover:bg-[#F1F4F1] cursor-pointer"
                    >
                      Review
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteHistoryItem(item.id)}
                    aria-label="Remove from local history"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#FDF2F2] hover:text-[#A62B2B] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
