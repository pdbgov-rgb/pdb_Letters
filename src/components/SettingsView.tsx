import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ExternalLink,
  FilePlus2,
  Link2,
  Loader2,
  LogOut,
} from 'lucide-react';
import { ConnectedSheetConfig, TranslationLanguage } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  user: User;
  defaultLanguage: TranslationLanguage;
  connectedSheet: ConnectedSheetConfig | null;
  isBusySheet: boolean;
  sheetError: string | null;
  sheetNotice: string | null;
  onChangeDefaultLanguage: (lang: TranslationLanguage) => void;
  onCreateNewSheet: () => Promise<void>;
  onConnectExistingSheet: (urlOrId: string, preferredTab?: string) => Promise<void>;
  onSwitchTab: (tabTitle: string) => Promise<void>;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  defaultLanguage,
  connectedSheet,
  isBusySheet,
  sheetError,
  sheetNotice,
  onChangeDefaultLanguage,
  onCreateNewSheet,
  onConnectExistingSheet,
  onSwitchTab,
  onSignOut,
}) => {
  const [sheetUrlInput, setSheetUrlInput] = useState('');

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetUrlInput.trim()) return;
    await onConnectExistingSheet(sheetUrlInput.trim());
    setSheetUrlInput('');
  };

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18201D]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#52605A]">
          Manage translation defaults, your connected Google Sheet, and phone installation.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Google Account */}
        <section className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#18201D]">Google Account</h2>
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#18201D]">
                {user.displayName || 'Connected Officer'}
              </p>
              <p className="truncate text-xs text-[#52605A]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3.5 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </section>

        {/* Default Translation Language */}
        <section className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
          <h2 className="text-sm font-semibold text-[#18201D]">Default Translation Language</h2>
          <p className="mt-1 text-xs text-[#52605A]">
            You can also switch between English and Tamil before or after every scan.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {(['English', 'Tamil'] as TranslationLanguage[]).map((lang) => {
              const selected = defaultLanguage === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onChangeDefaultLanguage(lang)}
                  className={`flex min-h-[48px] items-center justify-between rounded-xl border px-4 text-sm font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#144233] bg-[#EEF3F0] text-[#144233]'
                      : 'border-[#DFE4E0] bg-white text-[#52605A] hover:text-[#18201D]'
                  }`}
                >
                  <span>{lang === 'Tamil' ? 'தமிழ் (Tamil)' : 'English'}</span>
                  {selected && <Check className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Connected Google Sheet */}
      <section className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#18201D]">Google Sheets Register</h2>
            <p className="mt-1 text-xs text-[#52605A]">
              Columns created automatically: Serial No · Letter Date · Received Date · From · To ·
              Subject · Forwarded to · Signature.
            </p>
          </div>
          {connectedSheet && (
            <a
              href={connectedSheet.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl border border-[#144233] bg-white px-3.5 text-xs font-semibold text-[#144233] hover:bg-[#F1F4F1]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Sheet
            </a>
          )}
        </div>

        {connectedSheet && (
          <div className="mt-4 rounded-xl border border-[#DFE4E0] bg-[#F6F7F4] p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#18201D]">
                  {connectedSheet.title}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-[#52605A]">
                  ID: {connectedSheet.spreadsheetId}
                </p>
              </div>
              {connectedSheet.availableTabs.length > 1 && (
                <label className="flex items-center gap-2 text-xs font-medium text-[#52605A]">
                  <span>Tab</span>
                  <select
                    value={connectedSheet.sheetName}
                    onChange={(e) => onSwitchTab(e.target.value)}
                    disabled={isBusySheet}
                    className="rounded-lg border border-[#DFE4E0] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#18201D]"
                  >
                    {connectedSheet.availableTabs.map((tab) => (
                      <option key={tab.sheetId} value={tab.title}>
                        {tab.title}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}

        {sheetNotice && (
          <div className="mt-4 rounded-xl border border-[#B9D6C8] bg-[#EEF5F1] px-4 py-3 text-xs font-medium text-[#144233]">
            {sheetNotice}
          </div>
        )}
        {sheetError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#8B2222]"
          >
            {sheetError}
          </div>
        )}

        <div className="mt-5 grid gap-5 border-t border-[#DFE4E0] pt-5 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold text-[#18201D]">
              Option 1: Create a new official PDB register sheet
            </p>
            <p className="mt-1 text-xs text-[#52605A]">
              Creates a formatted spreadsheet in your Google Drive with frozen column headings A–H.
            </p>
            <button
              type="button"
              onClick={onCreateNewSheet}
              disabled={isBusySheet}
              className="mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#144233] px-4 text-xs font-semibold text-white hover:bg-[#0F3327] disabled:opacity-60 cursor-pointer"
            >
              {isBusySheet ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FilePlus2 className="h-4 w-4" />
              )}
              Create PDB Letter Register Sheet
            </button>
          </div>

          <form onSubmit={handleConnectSubmit}>
            <p className="text-xs font-semibold text-[#18201D]">
              Option 2: Connect an existing Google Sheet
            </p>
            <p className="mt-1 text-xs text-[#52605A]">
              Paste the full URL or ID of an existing spreadsheet you have edit access to.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={sheetUrlInput}
                onChange={(e) => setSheetUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="min-h-[44px] flex-1 rounded-xl border border-[#DFE4E0] bg-white px-3 text-xs text-[#18201D] focus:border-[#144233] focus:outline-none focus:ring-2 focus:ring-[#144233]/15"
              />
              <button
                type="submit"
                disabled={isBusySheet || !sheetUrlInput.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-4 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] disabled:opacity-50 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5" />
                Connect
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Install on Android & iOS */}
      <section className="rounded-2xl border border-[#DFE4E0] bg-white p-5">
        <h2 className="text-sm font-semibold text-[#18201D]">Install on Mobile Phone</h2>
        <p className="mt-1 text-xs text-[#52605A]">
          Install PDB Letter Register directly on Android or iPhone home screens for fast daily
          camera scanning in the registry office.
        </p>

        <div className="mt-4 max-w-xs">
          <PWAInstallButton variant="full" />
        </div>

        <div className="mt-5 grid gap-4 border-t border-[#DFE4E0] pt-4 text-xs text-[#52605A] sm:grid-cols-2">
          <div>
            <p className="font-semibold text-[#18201D]">Android (Chrome)</p>
            <p className="mt-1 leading-relaxed">
              Open this app URL in Google Chrome, tap the menu icon (⋮), and choose Install app or
              Add to Home screen. Camera access is granted inside the app when scanning.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#18201D]">iPhone / iPad (Safari)</p>
            <p className="mt-1 leading-relaxed">
              Open this app URL in Safari, tap Share, and select Add to Home Screen. Tap the icon
              to launch in standalone mode without browser toolbars.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
