import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Loader2,
  Save,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  DraftLetterRecord,
  ScannedPage,
  SheetRowRecord,
  TranslationLanguage,
} from '../types';

interface ReviewViewProps {
  draft: DraftLetterRecord;
  pages: ScannedPage[];
  isTranslating: boolean;
  isSaving: boolean;
  saveError: string | null;
  connectedSheetTitle: string | null;
  possibleDuplicate: SheetRowRecord | null;
  onUpdateDraft: (patch: Partial<DraftLetterRecord>) => void;
  onSwitchLanguage: (lang: TranslationLanguage) => void;
  onCancel: () => void;
  onSaveToSheet: () => void;
  onOpenSettings: () => void;
}

type ReviewTab = 'fields' | 'translation' | 'document';

export const ReviewView: React.FC<ReviewViewProps> = ({
  draft,
  pages,
  isTranslating,
  isSaving,
  saveError,
  connectedSheetTitle,
  possibleDuplicate,
  onUpdateDraft,
  onSwitchLanguage,
  onCancel,
  onSaveToSheet,
  onOpenSettings,
}) => {
  const [activeTab, setActiveTab] = useState<ReviewTab>('fields');
  const [copied, setCopied] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const isLowConf = (field: string, value: string) =>
    draft.lowConfidenceFields.includes(field) ||
    value.toLowerCase().includes('[unclear]') ||
    (field === 'receivedDate' && !value.trim());

  const handleCopyTranslation = async () => {
    const content = [
      draft.subject ? `Subject: ${draft.subject}` : '',
      draft.translatedText,
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const activePage = pages[previewIdx] || pages[0] || null;

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Back to scanner"
            className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DFE4E0] bg-white text-[#18201D] hover:bg-[#F1F4F1] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18201D]">
              Review Before Registering
            </h1>
            <p className="mt-0.5 text-xs text-[#52605A]">
              Detected: <strong className="text-[#18201D]">{draft.detectedLanguage || 'Unknown'}</strong>
              <span aria-hidden="true"> · </span>
              Target: <strong className="text-[#18201D]">{draft.targetLanguage}</strong>
              {draft.referenceNo && (
                <>
                  <span aria-hidden="true"> · </span>
                  Ref: <span className="font-mono text-[#18201D]">{draft.referenceNo}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Translation Language Switcher */}
        <div className="inline-flex self-start rounded-xl border border-[#DFE4E0] bg-white p-1 sm:self-auto">
          {(['English', 'Tamil'] as TranslationLanguage[]).map((lang) => (
            <button
              key={lang}
              type="button"
              disabled={isTranslating}
              onClick={() => {
                if (lang !== draft.targetLanguage) onSwitchLanguage(lang);
              }}
              className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                draft.targetLanguage === lang
                  ? 'bg-[#144233] text-white'
                  : 'text-[#52605A] hover:text-[#18201D]'
              }`}
            >
              {lang === 'Tamil' ? 'தமிழ் (Tamil)' : 'English'}
            </button>
          ))}
        </div>
      </div>

      {/* Notices */}
      {!connectedSheetTitle && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5C98E] bg-[#FCF7EC] px-4 py-3 text-sm text-[#6E5015] sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Connect or create a Google Sheet in Settings before saving this letter.</span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[36px] shrink-0 rounded-lg bg-[#9E7B33] px-3.5 text-xs font-semibold text-white hover:bg-[#826427] cursor-pointer"
          >
            Connect Sheet
          </button>
        </div>
      )}

      {possibleDuplicate && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E5C98E] bg-[#FCF7EC] px-4 py-3 text-sm text-[#6E5015]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Possible duplicate found in Google Sheets</p>
            <p className="mt-0.5 text-xs">
              Row {possibleDuplicate.rowNumber} (Serial No {possibleDuplicate.serialNo},{' '}
              {possibleDuplicate.letterDate || 'no date'}) has a matching subject or sender. Verify
              before saving.
            </p>
          </div>
        </div>
      )}

      {draft.confidenceNotes.length > 0 && (
        <div className="rounded-xl border border-[#DFE4E0] bg-white px-4 py-3">
          <p className="text-xs font-semibold text-[#9E7B33]">Items to double-check</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-[#52605A]">
            {draft.confidenceNotes.map((note, idx) => (
              <li key={idx}>{note}</li>
            ))}
          </ul>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2222]"
        >
          {saveError}
        </div>
      )}

      {/* Mobile Tab Bar */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#DFE4E0] bg-white p-1 lg:hidden">
        {(
          [
            { id: 'fields', label: 'Fields (8)' },
            { id: 'translation', label: 'Letter Text' },
            { id: 'document', label: 'Original Scan' },
          ] as Array<{ id: ReviewTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#144233] text-white'
                : 'text-[#52605A] hover:text-[#18201D]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Responsive Split Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Editable 8-field Register Form */}
        <div
          className={`space-y-4 lg:col-span-6 ${activeTab !== 'fields' ? 'hidden lg:block' : ''}`}
        >
          <div className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#18201D]">
              Letter Register Fields (Columns A–H)
            </h2>
            <p className="mt-0.5 text-xs text-[#52605A]">
              Edit any value before saving. Verify dates use DD/MM/YYYY format.
            </p>

            <div className="mt-5 space-y-4">
              {/* Row 1: Serial No + Letter Date + Received Date */}
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block">
                  <span className="text-xs font-semibold text-[#18201D]">1. Serial No</span>
                  <input
                    type="text"
                    value={draft.serialNo}
                    onChange={(e) => onUpdateDraft({ serialNo: e.target.value })}
                    placeholder="001"
                    className="mt-1.5 w-full rounded-xl border border-[#DFE4E0] bg-white px-3 py-2.5 font-mono text-sm tabular-nums text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#18201D]">
                    2. Letter Date
                    {isLowConf('letterDate', draft.letterDate) && (
                      <span className="ml-1.5 font-medium text-[#9E7B33]">Verify</span>
                    )}
                  </span>
                  <input
                    type="text"
                    value={draft.letterDate}
                    onChange={(e) => onUpdateDraft({ letterDate: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 font-mono text-sm tabular-nums text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                      isLowConf('letterDate', draft.letterDate)
                        ? 'border-[#D9A441] bg-[#FFFDF7]'
                        : 'border-[#DFE4E0]'
                    }`}
                  />
                  <span className="mt-1 block text-[11px] text-[#52605A]">Printed on letter</span>
                </label>

                <label className="block">
                  <span className="text-xs font-semibold text-[#18201D]">
                    3. Received Date
                    {isLowConf('receivedDate', draft.receivedDate) && (
                      <span className="ml-1.5 font-medium text-[#9E7B33]">Check stamp</span>
                    )}
                  </span>
                  <input
                    type="text"
                    value={draft.receivedDate}
                    onChange={(e) => onUpdateDraft({ receivedDate: e.target.value })}
                    placeholder="DD/MM/YYYY"
                    className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 font-mono text-sm tabular-nums text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                      isLowConf('receivedDate', draft.receivedDate)
                        ? 'border-[#D9A441] bg-[#FFFDF7]'
                        : 'border-[#DFE4E0]'
                    }`}
                  />
                  <span className="mt-1 block text-[11px] text-[#52605A]">
                    From PDB stamp only
                  </span>
                </label>
              </div>

              {/* From */}
              <label className="block">
                <span className="text-xs font-semibold text-[#18201D]">
                  4. From (Sender name, designation, institution/address)
                  {isLowConf('from', draft.from) && (
                    <span className="ml-1.5 font-medium text-[#9E7B33]">Verify</span>
                  )}
                </span>
                <textarea
                  rows={2}
                  value={draft.from}
                  onChange={(e) => onUpdateDraft({ from: e.target.value })}
                  placeholder="Sender details..."
                  className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm leading-relaxed text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                    isLowConf('from', draft.from)
                      ? 'border-[#D9A441] bg-[#FFFDF7]'
                      : 'border-[#DFE4E0]'
                  }`}
                />
              </label>

              {/* To */}
              <label className="block">
                <span className="text-xs font-semibold text-[#18201D]">
                  5. To (Recipient name, designation, institution/address)
                  {isLowConf('to', draft.to) && (
                    <span className="ml-1.5 font-medium text-[#9E7B33]">Verify</span>
                  )}
                </span>
                <textarea
                  rows={2}
                  value={draft.to}
                  onChange={(e) => onUpdateDraft({ to: e.target.value })}
                  placeholder="Recipient details..."
                  className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm leading-relaxed text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                    isLowConf('to', draft.to)
                      ? 'border-[#D9A441] bg-[#FFFDF7]'
                      : 'border-[#DFE4E0]'
                  }`}
                />
              </label>

              {/* Subject */}
              <label className="block">
                <span className="flex items-center justify-between text-xs font-semibold text-[#18201D]">
                  <span>
                    6. Subject (Translated to {draft.targetLanguage})
                    {isLowConf('subject', draft.subject) && (
                      <span className="ml-1.5 font-medium text-[#9E7B33]">Verify</span>
                    )}
                  </span>
                  {isTranslating && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#144233]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Translating...
                    </span>
                  )}
                </span>
                <textarea
                  rows={2}
                  value={draft.subject}
                  onChange={(e) => onUpdateDraft({ subject: e.target.value })}
                  placeholder="Complete translated subject..."
                  className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm leading-relaxed text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                    isLowConf('subject', draft.subject)
                      ? 'border-[#D9A441] bg-[#FFFDF7]'
                      : 'border-[#DFE4E0]'
                  }`}
                />
                {draft.subjectOriginal && draft.subjectOriginal !== draft.subject && (
                  <span className="mt-1 block text-[11px] text-[#52605A]">
                    Original: {draft.subjectOriginal}
                  </span>
                )}
              </label>

              {/* Forwarded to — ALWAYS EMPTY */}
              <div className="block">
                <span className="text-xs font-semibold text-[#18201D]">
                  7. Forwarded to
                </span>
                <input
                  type="text"
                  value=""
                  readOnly
                  aria-readonly="true"
                  placeholder="Always left blank for manual entry in Google Sheets"
                  className="mt-1.5 w-full cursor-not-allowed rounded-xl border border-dashed border-[#C9D1CD] bg-[#F6F7F4] px-3 py-2.5 text-sm text-[#52605A] placeholder:text-[#73807A]"
                />
              </div>

              {/* Signature */}
              <label className="block">
                <span className="text-xs font-semibold text-[#18201D]">
                  8. Signature (Signatory name & designation)
                  {isLowConf('signature', draft.signature) && (
                    <span className="ml-1.5 font-medium text-[#9E7B33]">Verify</span>
                  )}
                </span>
                <input
                  type="text"
                  value={draft.signature}
                  onChange={(e) => onUpdateDraft({ signature: e.target.value })}
                  placeholder="[Unclear] or signatory name and designation"
                  className={`mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5 text-sm text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15 ${
                    isLowConf('signature', draft.signature)
                      ? 'border-[#D9A441] bg-[#FFFDF7]'
                      : 'border-[#DFE4E0]'
                  }`}
                />
              </label>
            </div>
          </div>

          {/* Primary Confirm & Save actions */}
          <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving}
              className="min-h-[48px] rounded-xl border border-[#DFE4E0] bg-white px-5 py-3 text-sm font-semibold text-[#18201D] transition-colors hover:bg-[#F6F7F4] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSaveToSheet}
              disabled={isSaving || isTranslating || !connectedSheetTitle}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#144233] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving to Google Sheets...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Save to Google Sheets
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Translation Text + Original Scanned Pages */}
        <div
          className={`space-y-5 lg:col-span-6 ${
            activeTab === 'fields' ? 'hidden lg:block' : ''
          }`}
        >
          {/* Full Translated & Original Text */}
          <div
            className={`rounded-2xl border border-[#DFE4E0] bg-white p-5 ${
              activeTab === 'document' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#18201D]">
                Full Translated Letter ({draft.targetLanguage})
              </h2>
              <button
                type="button"
                onClick={handleCopyTranslation}
                disabled={isTranslating}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#144233] hover:bg-[#F1F4F1] cursor-pointer"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Translation'}
              </button>
            </div>

            {isTranslating ? (
              <div className="flex items-center justify-center py-12 text-sm text-[#52605A]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#144233]" />
                Translating full letter into {draft.targetLanguage}...
              </div>
            ) : (
              <div className="mt-3 max-h-[280px] overflow-y-auto rounded-xl border border-[#DFE4E0] bg-[#FAFBF9] p-4 text-sm leading-relaxed whitespace-pre-wrap text-[#18201D]">
                {draft.translatedText || 'No translated text available.'}
              </div>
            )}

            <div className="mt-4 border-t border-[#DFE4E0] pt-4">
              <h3 className="text-xs font-semibold text-[#52605A]">
                Original Extracted OCR Text ({draft.detectedLanguage || 'Source'})
              </h3>
              <div className="mt-2 max-h-[200px] overflow-y-auto rounded-xl border border-[#DFE4E0] bg-[#F6F7F4] p-4 text-xs leading-relaxed whitespace-pre-wrap text-[#2C3733]">
                {draft.originalText || 'No extracted text available.'}
              </div>
            </div>
          </div>

          {/* Original Scanned Image / PDF Viewer */}
          <div
            className={`rounded-2xl border border-[#DFE4E0] bg-white p-4 ${
              activeTab === 'translation' ? 'hidden lg:block' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-3">
              <h2 className="text-sm font-semibold text-[#18201D]">
                Original Scanned Document
              </h2>
              {activePage && !activePage.isPdf && (
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DFE4E0] bg-white px-2.5 text-xs font-medium text-[#52605A] hover:text-[#18201D] cursor-pointer"
                >
                  {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                  {zoomed ? 'Fit' : 'Zoom'}
                </button>
              )}
            </div>

            {activePage ? (
              <>
                <div className="max-h-[420px] overflow-auto rounded-xl border border-[#DFE4E0] bg-[#E8ECE9] p-3">
                  {activePage.isPdf ? (
                    <div className="flex flex-col items-center justify-center py-10 text-center">
                      <FileText className="h-10 w-10 text-[#144233]" />
                      <p className="mt-2 text-sm font-medium text-[#18201D]">{activePage.name}</p>
                      <p className="mt-1 text-xs text-[#52605A]">
                        PDF source file ({Math.max(1, Math.round(activePage.sizeBytes / 1024))} KB)
                      </p>
                    </div>
                  ) : (
                    <img
                      src={activePage.processedDataUrl}
                      alt={activePage.name}
                      className={
                        zoomed
                          ? 'w-[175%] max-w-none rounded-md object-contain'
                          : 'mx-auto max-h-[380px] w-auto rounded-md object-contain'
                      }
                    />
                  )}
                </div>

                {pages.length > 1 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {pages.map((p, idx) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPreviewIdx(idx)}
                        className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                          idx === previewIdx
                            ? 'bg-[#144233] text-white'
                            : 'bg-[#F1F4F1] text-[#52605A] hover:text-[#18201D]'
                        }`}
                      >
                        Page {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-xl bg-[#F6F7F4] p-8 text-center text-xs text-[#52605A]">
                Draft loaded from local history ({draft.previewCount} page
                {draft.previewCount === 1 ? '' : 's'}). Source image preview is cleared after
                reloading to save phone storage.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
