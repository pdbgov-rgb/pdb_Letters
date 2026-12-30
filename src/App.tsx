import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Home,
  Loader2,
  RefreshCw,
  Settings,
  WifiOff,
} from 'lucide-react';
import {
  AppView,
  ConnectedSheetConfig,
  DraftLetterRecord,
  LetterAnalysisResult,
  ScannedPage,
  SheetRowRecord,
  TranslationLanguage,
} from './types';
import { googleSignIn, initAuth, logout } from './lib/firebaseAuth';
import {
  appendLetterRow,
  computeNextSerialNo,
  connectExistingSpreadsheet,
  createPdbSpreadsheet,
  deleteLetterRow,
  fetchSheetRows,
  findPossibleDuplicate,
  SheetsApiError,
} from './lib/googleSheets';
import {
  loadHistory,
  loadPreferences,
  removeHistoryItem,
  savePreferences,
  upsertHistoryItem,
} from './lib/storage';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SignedOutLanding } from './components/SignedOutLanding';
import { DashboardView } from './components/DashboardView';
import { ScannerView } from './components/ScannerView';
import { ReviewView } from './components/ReviewView';
import { RegisterView } from './components/RegisterView';
import { SettingsView } from './components/SettingsView';
import { ConfirmDialog } from './components/ConfirmDialog';

const EMBLEM_SRC = '/src/assets/images/pdb_emblem_1798536166425.jpg';

export default function App() {
  const isOnline = useOnlineStatus();

  // Auth state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Navigation & Preferences
  const [view, setView] = useState<AppView>('dashboard');
  const [scannerLaunchMode, setScannerLaunchMode] = useState<'camera' | 'upload' | null>(null);
  const [prefs, setPrefs] = useState(() => loadPreferences());
  const [history, setHistory] = useState<DraftLetterRecord[]>(() => loadHistory());
  const [emblemFailed, setEmblemFailed] = useState(false);

  // Google Sheet live data
  const [sheetRows, setSheetRows] = useState<SheetRowRecord[]>([]);
  const [isLoadingSheet, setIsLoadingSheet] = useState(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const [isBusySheet, setIsBusySheet] = useState(false);

  // Scanning & AI analysis state
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [targetLanguage, setTargetLanguage] = useState<TranslationLanguage>(prefs.defaultLanguage);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  // Review draft state
  const [activeDraft, setActiveDraft] = useState<DraftLetterRecord | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Registration confirmation modal
  const [savedSuccess, setSavedSuccess] = useState<{
    serialNo: string;
    subject: string;
    rowNumber?: number;
    spreadsheetUrl: string;
  } | null>(null);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const handleAuthExpired = useCallback(() => {
    setNeedsAuth(true);
    setToken(null);
    setAuthNotice('Your Google Sheets session expired. Please sign in again to continue.');
  }, []);

  const refreshSheetRows = useCallback(
    async (activeToken: string, sheetConfig: ConnectedSheetConfig | null) => {
      if (!sheetConfig) {
        setSheetRows([]);
        return;
      }
      setIsLoadingSheet(true);
      setSheetError(null);
      try {
        const { rows } = await fetchSheetRows(
          activeToken,
          sheetConfig.spreadsheetId,
          sheetConfig.sheetName
        );
        setSheetRows(rows);
      } catch (err) {
        if (err instanceof SheetsApiError && err.status === 401) {
          handleAuthExpired();
          return;
        }
        setSheetError(
          err instanceof Error ? err.message : 'Unable to read data from Google Sheets.'
        );
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleAuthExpired]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setAuthNotice(null);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      (errorMessage) => {
        setUser(null);
        setToken(null);
        if (errorMessage) {
          setAuthNotice(errorMessage);
        }
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token && prefs.connectedSheet) {
      refreshSheetRows(token, prefs.connectedSheet);
    }
  }, [token, prefs.connectedSheet?.spreadsheetId, prefs.connectedSheet?.sheetName, refreshSheetRows]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      // Redirects the browser tab to Google Sign-In (avoids iPhone Safari popup blockers)
      await googleSignIn();
    } catch (err) {
      console.error('Sign in failed:', err);
      setAuthNotice(
        'Sign-in could not be started. Please check your connection and try again.'
      );
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setSheetRows([]);
    setActiveDraft(null);
    setPages([]);
    setView('dashboard');
  };

  const updatePrefs = (next: typeof prefs) => {
    setPrefs(next);
    savePreferences(next);
  };

  const handleChangeDefaultLanguage = (lang: TranslationLanguage) => {
    updatePrefs({ ...prefs, defaultLanguage: lang });
    setTargetLanguage(lang);
  };

  const handleCreateNewSheet = async () => {
    if (!token) return handleAuthExpired();
    setIsBusySheet(true);
    setSheetError(null);
    setSheetNotice(null);
    try {
      const created = await createPdbSpreadsheet(token);
      updatePrefs({ ...prefs, connectedSheet: created });
      setSheetRows([]);
      setSheetNotice(
        `Created "${created.title}" with official column headings A–H. Ready for letter registration.`
      );
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) return handleAuthExpired();
      setSheetError(err instanceof Error ? err.message : 'Could not create Google Sheet.');
    } finally {
      setIsBusySheet(false);
    }
  };

  const handleConnectExistingSheet = async (urlOrId: string, preferredTab?: string) => {
    if (!token) return handleAuthExpired();
    setIsBusySheet(true);
    setSheetError(null);
    setSheetNotice(null);
    try {
      const connected = await connectExistingSpreadsheet(token, urlOrId, preferredTab);
      updatePrefs({ ...prefs, connectedSheet: connected });
      await refreshSheetRows(token, connected);
      setSheetNotice(`Connected to "${connected.title}" (Tab: ${connected.sheetName}).`);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) return handleAuthExpired();
      setSheetError(err instanceof Error ? err.message : 'Could not connect Google Sheet.');
    } finally {
      setIsBusySheet(false);
    }
  };

  const handleSwitchSheetTab = async (tabTitle: string) => {
    if (!prefs.connectedSheet || !token) return;
    const target = prefs.connectedSheet.availableTabs.find((t) => t.title === tabTitle);
    if (!target) return;
    const updated: ConnectedSheetConfig = {
      ...prefs.connectedSheet,
      sheetName: target.title,
      sheetId: target.sheetId,
    };
    updatePrefs({ ...prefs, connectedSheet: updated });
    await refreshSheetRows(token, updated);
  };

  const handleAnalyzeLetter = async () => {
    if (pages.length === 0) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    try {
      const res = await fetch('/api/analyze-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetLanguage,
          documents: pages.map((p) => ({
            name: p.name,
            mimeType: p.isPdf ? 'application/pdf' : 'image/jpeg',
            base64: p.isPdf ? p.originalDataUrl : p.processedDataUrl,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Document analysis failed.');
      }

      const result = data as LetterAnalysisResult;
      const nowIso = new Date().toISOString();
      const nextSerial = computeNextSerialNo(sheetRows);

      const draft: DraftLetterRecord = {
        id: `draft_${Date.now()}`,
        createdAt: nowIso,
        updatedAt: nowIso,
        status: 'draft',
        serialNo: nextSerial,
        letterDate: result.letterDate || '',
        receivedDate: result.receivedDate || '',
        referenceNo: result.referenceNo || '',
        from: result.from || '',
        to: result.to || '',
        subjectOriginal: result.subjectOriginal || '',
        subject: result.subjectTranslated || result.subjectOriginal || '',
        forwardedTo: '', // ALWAYS blank in Google Sheets
        signature: result.signature || '',
        detectedLanguage: result.detectedLanguage || 'Unknown',
        targetLanguage: result.targetLanguage || targetLanguage,
        originalText: result.originalText || '',
        translatedText: result.translatedText || '',
        confidenceNotes: result.confidenceNotes || [],
        lowConfidenceFields: result.lowConfidenceFields || [],
        previewCount: pages.length,
        previewMimeSummary: pages.some((p) => p.isPdf) ? 'PDF' : 'Image',
      };

      setActiveDraft(draft);
      setSaveError(null);
      setHistory(upsertHistoryItem(draft));
      setView('review');
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : 'Unable to analyze document. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateDraft = (patch: Partial<DraftLetterRecord>) => {
    setActiveDraft((prev) => {
      if (!prev) return prev;
      const next: DraftLetterRecord = {
        ...prev,
        ...patch,
        forwardedTo: '', // enforce blank
        updatedAt: new Date().toISOString(),
      };
      setHistory(upsertHistoryItem(next));
      return next;
    });
  };

  const handleSwitchReviewLanguage = async (lang: TranslationLanguage) => {
    if (!activeDraft) return;
    setIsTranslating(true);
    setSaveError(null);
    try {
      const res = await fetch('/api/translate-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          originalText: activeDraft.originalText,
          subjectOriginal: activeDraft.subjectOriginal || activeDraft.subject,
          detectedLanguage: activeDraft.detectedLanguage,
          targetLanguage: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not re-translate letter.');
      }
      handleUpdateDraft({
        targetLanguage: lang,
        subject: data.subjectTranslated || activeDraft.subject,
        translatedText: data.translatedText || activeDraft.translatedText,
      });
      setTargetLanguage(lang);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setIsTranslating(false);
    }
  };

  const possibleDuplicate = useMemo(() => {
    if (!activeDraft) return null;
    return findPossibleDuplicate(sheetRows, {
      serialNo: activeDraft.serialNo,
      letterDate: activeDraft.letterDate,
      from: activeDraft.from,
      subject: activeDraft.subject,
    });
  }, [activeDraft, sheetRows]);

  const executeSaveToSheet = async () => {
    if (!activeDraft) return;
    if (!token) return handleAuthExpired();
    if (!prefs.connectedSheet) {
      setSaveError('Please connect or create a Google Sheet in Settings first.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setShowDuplicateConfirm(false);
    try {
      const result = await appendLetterRow(
        token,
        prefs.connectedSheet.spreadsheetId,
        prefs.connectedSheet.sheetName,
        {
          serialNo: activeDraft.serialNo,
          letterDate: activeDraft.letterDate,
          receivedDate: activeDraft.receivedDate,
          from: activeDraft.from,
          to: activeDraft.to,
          subject: activeDraft.subject,
          signature: activeDraft.signature,
        }
      );

      const confirmed: DraftLetterRecord = {
        ...activeDraft,
        status: 'registered',
        forwardedTo: '',
        updatedAt: new Date().toISOString(),
        registeredRowNumber: result.rowNumber,
        spreadsheetId: prefs.connectedSheet.spreadsheetId,
      };
      setHistory(upsertHistoryItem(confirmed));

      await refreshSheetRows(token, prefs.connectedSheet);

      setSavedSuccess({
        serialNo: activeDraft.serialNo,
        subject: activeDraft.subject,
        rowNumber: result.rowNumber,
        spreadsheetUrl: prefs.connectedSheet.spreadsheetUrl,
      });
      setActiveDraft(null);
      setPages([]);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) {
        return handleAuthExpired();
      }
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save row to Google Sheets.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveToSheet = async () => {
    if (possibleDuplicate) {
      setShowDuplicateConfirm(true);
      return;
    }
    await executeSaveToSheet();
  };

  const handleDeleteSheetRow = async (row: SheetRowRecord) => {
    if (!token) return handleAuthExpired();
    if (!prefs.connectedSheet) return;
    try {
      await deleteLetterRow(
        token,
        prefs.connectedSheet.spreadsheetId,
        prefs.connectedSheet.sheetId,
        row.rowNumber
      );
      await refreshSheetRows(token, prefs.connectedSheet);
    } catch (err) {
      if (err instanceof SheetsApiError && err.status === 401) return handleAuthExpired();
      setSheetError(err instanceof Error ? err.message : 'Failed to delete row from Google Sheet.');
    }
  };

  const handleOpenScanner = (mode: 'camera' | 'upload' | null = null) => {
    setAnalyzeError(null);
    setScannerLaunchMode(mode);
    setView('scanner');
  };

  const handleResumeDraft = (draft: DraftLetterRecord) => {
    setActiveDraft(draft);
    setPages([]);
    setSaveError(null);
    setView('review');
  };

  // Loading state while checking auth
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F7F4] text-[#144233]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin" />
          <p className="text-sm font-medium text-[#52605A]">Loading PDB Letter Register...</p>
        </div>
      </div>
    );
  }

  // Signed-out landing screen (no mock data!)
  if (needsAuth || !user) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const navItems: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Home', icon: <Home className="h-5 w-5" /> },
    { id: 'scanner', label: 'Scan', icon: <Camera className="h-5 w-5" /> },
    { id: 'register', label: 'Register', icon: <FileSpreadsheet className="h-5 w-5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-5 w-5" /> },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#18201D]">
      {/* Top Bar (strict single-row 3-zone contract, <=52px mobile height) */}
      <header className="sticky top-0 z-30 border-b border-[#DFE4E0] bg-white/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-6 px-4 sm:h-14 sm:px-6">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => setView('dashboard')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {!emblemFailed ? (
              <img
                src={EMBLEM_SRC}
                alt="PDB emblem"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="h-8 w-8 rounded-lg object-cover shrink-0"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#144233] font-display text-xs font-bold text-[#C5A059]">
                PDB
              </div>
            )}
            <span className="font-display text-base font-semibold tracking-tight text-[#144233]">
              PDB Letter Register
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#52605A] md:flex">
            {navItems.map((item) => {
              const active = view === item.id || (view === 'review' && item.id === 'scanner');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`whitespace-nowrap shrink-0 border-b-2 py-4 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#144233] font-semibold text-[#144233]'
                      : 'border-transparent hover:text-[#18201D]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action / Install */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="header" />
            </div>
            <button
              type="button"
              onClick={() => handleOpenScanner('camera')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#144233] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F3327] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 shrink-0" />
              <span>Scan</span>
            </button>
          </div>
        </div>
      </header>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="border-b border-[#E5C98E] bg-[#FCF7EC] px-4 py-2 text-center text-xs font-medium text-[#6E5015]">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5" />
            Offline mode — OCR, translation, and Google Sheets sync require an internet connection.
          </span>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-24 sm:px-6 sm:pt-7 md:pb-12">
        {view === 'dashboard' && (
          <DashboardView
            connectedSheet={prefs.connectedSheet}
            sheetRows={sheetRows}
            isLoadingSheet={isLoadingSheet}
            history={history}
            onScanNew={() => handleOpenScanner('camera')}
            onUploadDocument={() => handleOpenScanner('upload')}
            onOpenRegister={() => setView('register')}
            onOpenSettings={() => setView('settings')}
            onResumeDraft={handleResumeDraft}
            onDeleteHistoryItem={(id) => setHistory(removeHistoryItem(id))}
          />
        )}

        {view === 'scanner' && (
          <ScannerView
            pages={pages}
            setPages={setPages}
            targetLanguage={targetLanguage}
            setTargetLanguage={setTargetLanguage}
            isAnalyzing={isAnalyzing}
            analyzeError={analyzeError}
            onAnalyze={handleAnalyzeLetter}
            initialOpenMode={scannerLaunchMode}
            onClearInitialMode={() => setScannerLaunchMode(null)}
          />
        )}

        {view === 'review' && activeDraft && (
          <ReviewView
            draft={activeDraft}
            pages={pages}
            isTranslating={isTranslating}
            isSaving={isSaving}
            saveError={saveError}
            connectedSheetTitle={prefs.connectedSheet?.title || null}
            possibleDuplicate={possibleDuplicate}
            onUpdateDraft={handleUpdateDraft}
            onSwitchLanguage={handleSwitchReviewLanguage}
            onCancel={() => setView('scanner')}
            onSaveToSheet={handleSaveToSheet}
            onOpenSettings={() => setView('settings')}
          />
        )}

        {view === 'register' && (
          <RegisterView
            sheet={prefs.connectedSheet}
            rows={sheetRows}
            isLoading={isLoadingSheet}
            error={sheetError}
            onRefresh={() => token && refreshSheetRows(token, prefs.connectedSheet)}
            onDeleteRow={handleDeleteSheetRow}
            onOpenSettings={() => setView('settings')}
            onStartScan={() => handleOpenScanner('camera')}
          />
        )}

        {view === 'settings' && (
          <SettingsView
            user={user}
            defaultLanguage={prefs.defaultLanguage}
            connectedSheet={prefs.connectedSheet}
            isBusySheet={isBusySheet}
            sheetError={sheetError}
            sheetNotice={sheetNotice}
            onChangeDefaultLanguage={handleChangeDefaultLanguage}
            onCreateNewSheet={handleCreateNewSheet}
            onConnectExistingSheet={handleConnectExistingSheet}
            onSwitchTab={handleSwitchSheetTab}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      {/* Fixed Mobile Bottom Tab Navigation (<=60px + safe area; combined with 52px header stays well under 15% cap) */}
      <nav
        aria-label="Primary mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DFE4E0] bg-white/95 backdrop-blur-md pb-safe md:hidden"
      >
        <div className="grid h-[58px] grid-cols-4 items-center">
          {navItems.map((item) => {
            const active = view === item.id || (view === 'review' && item.id === 'scanner');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] transition-colors cursor-pointer ${
                  active ? 'font-semibold text-[#144233]' : 'font-medium text-[#52605A]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Registration Confirmation Modal (supports consecutive scanning!) */}
      {savedSuccess && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEF5F1] text-[#144233]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-[#18201D]">
                  Letter Registered Successfully
                </h3>
                <p className="mt-1 text-sm text-[#52605A]">
                  Saved directly to Google Sheets with Forwarded to left blank for manual entry.
                </p>
              </div>
            </div>

            <dl className="mt-4 divide-y divide-[#DFE4E0] rounded-xl border border-[#DFE4E0] bg-[#F6F7F4] px-4 py-2 text-sm">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-[#52605A]">Serial No</dt>
                <dd className="font-mono font-semibold tabular-nums text-[#144233]">
                  {savedSuccess.serialNo}
                </dd>
              </div>
              {savedSuccess.rowNumber && (
                <div className="flex justify-between gap-3 py-2">
                  <dt className="text-[#52605A]">Sheet Row</dt>
                  <dd className="font-mono tabular-nums text-[#18201D]">
                    {savedSuccess.rowNumber}
                  </dd>
                </div>
              )}
              <div className="py-2">
                <dt className="text-xs text-[#52605A]">Subject</dt>
                <dd className="mt-0.5 text-sm font-medium text-[#18201D]">
                  {savedSuccess.subject || '—'}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSavedSuccess(null);
                  handleOpenScanner('camera');
                }}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#144233] px-4 text-sm font-semibold text-white hover:bg-[#0F3327] cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Scan Next Letter
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={savedSuccess.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Sheet
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setSavedSuccess(null);
                    setView('register');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  View Register
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Registration Confirmation Dialog */}
      <ConfirmDialog
        open={showDuplicateConfirm && Boolean(possibleDuplicate)}
        title="Possible duplicate letter detected"
        description="A row in your Google Sheet already matches this serial number or has the same subject and sender/date. Do you still want to append this letter as a new row?"
        confirmLabel="Register Anyway"
        isBusy={isSaving}
        details={
          possibleDuplicate
            ? [
                { label: 'Existing Row', value: `Row ${possibleDuplicate.rowNumber}` },
                { label: 'Existing Serial No', value: possibleDuplicate.serialNo || '—' },
                { label: 'Existing Date', value: possibleDuplicate.letterDate || '—' },
                { label: 'Subject', value: possibleDuplicate.subject || '—' },
              ]
            : undefined
        }
        onConfirm={executeSaveToSheet}
        onCancel={() => setShowDuplicateConfirm(false)}
      />
    </div>
  );
}
