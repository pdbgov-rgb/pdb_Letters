import React, { useMemo, useState } from 'react';
import {
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConnectedSheetConfig, SheetRowRecord } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface RegisterViewProps {
  sheet: ConnectedSheetConfig | null;
  rows: SheetRowRecord[];
  isLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  onDeleteRow: (row: SheetRowRecord) => Promise<void>;
  onOpenSettings: () => void;
  onStartScan: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  sheet,
  rows,
  isLoading,
  error,
  onRefresh,
  onDeleteRow,
  onOpenSettings,
  onStartScan,
}) => {
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [selectedRow, setSelectedRow] = useState<SheetRowRecord | null>(null);
  const [rowToDelete, setRowToDelete] = useState<SheetRowRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (r) =>
            r.serialNo.toLowerCase().includes(q) ||
            r.letterDate.toLowerCase().includes(q) ||
            r.receivedDate.toLowerCase().includes(q) ||
            r.from.toLowerCase().includes(q) ||
            r.to.toLowerCase().includes(q) ||
            r.subject.toLowerCase().includes(q) ||
            r.signature.toLowerCase().includes(q)
        )
      : [...rows];

    return sortOrder === 'newest'
      ? list.sort((a, b) => b.rowNumber - a.rowNumber)
      : list.sort((a, b) => a.rowNumber - b.rowNumber);
  }, [rows, query, sortOrder]);

  const handleConfirmDelete = async () => {
    if (!rowToDelete) return;
    setIsDeleting(true);
    try {
      await onDeleteRow(rowToDelete);
      if (selectedRow?.rowNumber === rowToDelete.rowNumber) {
        setSelectedRow(null);
      }
      setRowToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!sheet) {
    return (
      <div className="rounded-2xl border border-[#DFE4E0] bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF3F0] text-[#144233]">
          <FileSpreadsheet className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-display text-xl font-semibold text-[#18201D]">
          Connect a Google Sheet
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#52605A]">
          Create a new official PDB Incoming Letter Register spreadsheet or connect an existing
          Google Sheet to view and search registered correspondence.
        </p>
        <button
          type="button"
          onClick={onOpenSettings}
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#144233] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F3327] cursor-pointer"
        >
          Go to Settings
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18201D]">
            Letter Register
          </h1>
          <p className="mt-0.5 text-xs text-[#52605A]">
            {sheet.title} · Tab: {sheet.sheetName} ·{' '}
            <span className="tabular-nums">{rows.length}</span> registered
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3.5 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <a
            href={sheet.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#144233] px-3.5 text-xs font-semibold text-white hover:bg-[#0F3327]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Google Sheet
          </a>
        </div>
      </div>

      {/* Search & Sort Controls */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#52605A]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by serial no, date, sender, or subject..."
            className="min-h-[44px] w-full rounded-xl border border-[#DFE4E0] bg-white py-2.5 pr-9 pl-10 text-sm text-[#18201D] placeholder:text-[#73807A] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#F1F4F1] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-[#DFE4E0] bg-white p-1 self-start">
          {(['newest', 'oldest'] as const).map((order) => (
            <button
              key={order}
              type="button"
              onClick={() => setSortOrder(order)}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                sortOrder === order
                  ? 'bg-[#144233] text-white'
                  : 'text-[#52605A] hover:text-[#18201D]'
              }`}
            >
              {order}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2222]"
        >
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && rows.length === 0 ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl border border-[#DFE4E0] bg-white" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-[#DFE4E0] bg-white p-8 text-center">
          <p className="text-sm font-semibold text-[#18201D]">
            {query ? 'No matching letters found' : 'No registered letters yet'}
          </p>
          <p className="mt-1 text-xs text-[#52605A]">
            {query
              ? 'Try another serial number, date, sender name, or keyword.'
              : 'Scan an official incoming letter and confirm the review form to record the first row.'}
          </p>
          {!query && (
            <button
              type="button"
              onClick={onStartScan}
              className="mt-4 inline-flex min-h-[42px] items-center rounded-xl bg-[#144233] px-4 text-xs font-semibold text-white hover:bg-[#0F3327] cursor-pointer"
            >
              Scan New Letter
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#DFE4E0] bg-white lg:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#DFE4E0] bg-[#F6F7F4] text-xs font-semibold text-[#52605A]">
                  <tr>
                    <th className="px-4 py-3 whitespace-nowrap">Serial No</th>
                    <th className="px-4 py-3 whitespace-nowrap">Letter Date</th>
                    <th className="px-4 py-3 whitespace-nowrap">Received Date</th>
                    <th className="px-4 py-3">From</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3 whitespace-nowrap">Forwarded to</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE4E0]">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      onClick={() => setSelectedRow(row)}
                      className="cursor-pointer transition-colors hover:bg-[#F9FAF8]"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-[#144233] whitespace-nowrap">
                        {row.serialNo || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#18201D] whitespace-nowrap">
                        {row.letterDate || '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[#18201D] whitespace-nowrap">
                        {row.receivedDate || '—'}
                      </td>
                      <td className="max-w-[210px] px-4 py-3.5 text-xs text-[#18201D]">
                        <p className="line-clamp-2">{row.from || '—'}</p>
                      </td>
                      <td className="max-w-[280px] px-4 py-3.5 text-xs font-medium text-[#18201D]">
                        <p className="line-clamp-2">{row.subject || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#52605A]">
                        {row.forwardedTo || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRowToDelete(row);
                          }}
                          aria-label={`Delete serial ${row.serialNo}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#FDF2F2] hover:text-[#A62B2B] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="divide-y divide-[#DFE4E0] overflow-hidden rounded-2xl border border-[#DFE4E0] bg-white lg:hidden">
            {filteredRows.map((row) => (
              <div
                key={row.rowNumber}
                onClick={() => setSelectedRow(row)}
                className="flex cursor-pointer items-start justify-between gap-3 p-4 transition-colors active:bg-[#F6F7F4]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#52605A]">
                    <span className="font-mono font-semibold tabular-nums text-[#144233]">
                      No. {row.serialNo || '—'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Rec: {row.receivedDate || '—'}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#18201D]">
                    {row.subject || '(No subject)'}
                  </p>
                  <p className="mt-1 truncate text-xs text-[#52605A]">{row.from || '—'}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRowToDelete(row);
                  }}
                  aria-label={`Delete serial ${row.serialNo}`}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#FDF2F2] hover:text-[#A62B2B] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Row Detail Modal */}
      {selectedRow && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold tabular-nums text-[#144233]">
                  Serial No. {selectedRow.serialNo || '—'} · Row {selectedRow.rowNumber}
                </p>
                <h3 className="mt-1 text-lg font-semibold text-[#18201D]">
                  Registered Letter Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                aria-label="Close"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#F1F4F1] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <dl className="mt-4 divide-y divide-[#DFE4E0] border-y border-[#DFE4E0] text-sm">
              {[
                { label: 'Letter Date', value: selectedRow.letterDate, mono: true },
                { label: 'Received Date', value: selectedRow.receivedDate, mono: true },
                { label: 'From', value: selectedRow.from },
                { label: 'To', value: selectedRow.to },
                { label: 'Subject', value: selectedRow.subject },
                {
                  label: 'Forwarded to',
                  value: selectedRow.forwardedTo || '(Blank — pending manual office entry)',
                },
                { label: 'Signature', value: selectedRow.signature },
              ].map((item) => (
                <div key={item.label} className="py-3">
                  <dt className="text-xs font-medium text-[#52605A]">{item.label}</dt>
                  <dd
                    className={`mt-1 whitespace-pre-wrap text-[#18201D] ${
                      item.mono ? 'font-mono tabular-nums' : ''
                    }`}
                  >
                    {item.value || '—'}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex justify-between gap-3">
              <button
                type="button"
                onClick={() => setRowToDelete(selectedRow)}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5B8B8] bg-white px-4 text-xs font-semibold text-[#A62B2B] hover:bg-[#FDF2F2] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Record
              </button>
              <button
                type="button"
                onClick={() => setSelectedRow(null)}
                className="min-h-[42px] rounded-xl bg-[#144233] px-5 text-xs font-semibold text-white hover:bg-[#0F3327] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(rowToDelete)}
        title="Delete registered letter from Google Sheets?"
        description="This will permanently remove the selected row from your connected Google Sheet register. This action cannot be undone."
        destructive
        isBusy={isDeleting}
        confirmLabel="Delete Row"
        details={
          rowToDelete
            ? [
                { label: 'Serial No', value: rowToDelete.serialNo || '—' },
                { label: 'Sheet Row', value: String(rowToDelete.rowNumber) },
                { label: 'Subject', value: rowToDelete.subject || '—' },
              ]
            : undefined
        }
        onConfirm={handleConfirmDelete}
        onCancel={() => setRowToDelete(null)}
      />
    </div>
  );
};
