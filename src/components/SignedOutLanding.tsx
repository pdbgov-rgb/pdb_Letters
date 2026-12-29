import React, { useState } from 'react';
import { Camera, FileSpreadsheet, Languages, ShieldCheck } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const EMBLEM_SRC = '/src/assets/images/pdb_emblem_1798536166425.jpg';
const OFFICE_SRC = '/src/assets/images/pdb_office_scene_1798536169289.jpg';

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#18201D]">
      <header className="border-b border-[#DFE4E0] bg-white/90 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-5">
          <div className="flex items-center gap-3">
            {!emblemFailed ? (
              <img
                src={EMBLEM_SRC}
                alt="Palmyrah Development Board emblem"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="h-9 w-9 rounded-lg object-cover shrink-0"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#144233] font-display text-sm font-bold text-[#C5A059]">
                PDB
              </div>
            )}
            <span className="font-display text-base font-semibold tracking-tight text-[#144233] whitespace-nowrap">
              PDB Letter Register
            </span>
          </div>
          <PWAInstallButton variant="header" />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 lg:py-14">
        <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[#9E7B33]">
              Palmyrah Development Board · Sri Lanka
            </p>
            <h1 className="mt-3 font-display text-3xl leading-[1.15] font-semibold tracking-tight text-[#18201D] [text-wrap:balance] sm:text-4xl lg:text-[2.75rem]">
              Official incoming letter scanner and register
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#52605A]">
              Scan paper correspondence or upload PDFs, recognize Sinhala, Tamil, English, and
              international scripts, translate full letters into English or Tamil, verify every
              extracted date and stamp, and append records directly to your Google Sheets register.
            </p>

            <div className="mt-7 divide-y divide-[#DFE4E0] border-y border-[#DFE4E0] text-sm">
              <div className="flex items-start gap-3 py-3.5">
                <Camera className="mt-0.5 h-4 w-4 shrink-0 text-[#144233]" />
                <div>
                  <span className="font-semibold text-[#18201D]">Mobile scanning & PDF OCR</span>
                  <span className="text-[#52605A]">
                    {' '}
                    — Separates Letter Date from the PDB Received Date stamp automatically.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3 py-3.5">
                <Languages className="mt-0.5 h-4 w-4 shrink-0 text-[#144233]" />
                <div>
                  <span className="font-semibold text-[#18201D]">Full letter translation</span>
                  <span className="text-[#52605A]">
                    {' '}
                    — Preserves formal administrative tone, Tamil Unicode, reference numbers, and
                    amounts.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3 py-3.5">
                <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-[#144233]" />
                <div>
                  <span className="font-semibold text-[#18201D]">Direct Google Sheets sync</span>
                  <span className="text-[#52605A]">
                    {' '}
                    — Creates and updates your 8-column official register with consecutive serial
                    numbers.
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-7 max-w-sm">
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="gsi-material-button"
              >
                <span className="gsi-material-button-content-wrapper">
                  <svg
                    className="gsi-material-button-icon"
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                  <span>{isSigningIn ? 'Connecting Google Account...' : 'Sign in with Google'}</span>
                </span>
              </button>

              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#52605A]">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#144233]" />
                <span>
                  Requests permission to access Google Sheets so the app can create, read, and
                  append verified entries to your letter register. No letter is saved without manual
                  confirmation.
                </span>
              </p>

              {notice && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#8B2222]"
                >
                  {notice}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[260px] overflow-hidden rounded-2xl border border-[#DFE4E0] bg-[#144233]">
              {!photoFailed ? (
                <img
                  src={OFFICE_SRC}
                  alt="Official correspondence letters and brass date stamp on a Sri Lankan registry desk"
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center text-[#F6F7F4]">
                  <span className="font-display text-2xl font-semibold text-[#C5A059]">
                    Palmyrah Development Board
                  </span>
                  <span className="mt-2 text-sm text-[#DFE4E0]">
                    Registry Office · Incoming Correspondence System
                  </span>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 text-white">
                <p className="text-xs font-medium tracking-wide text-[#E7D3A3]">
                  Eight-column official ledger format
                </p>
                <p className="mt-1 text-sm leading-snug text-white/95">
                  Serial No · Letter Date · Received Date · From · To · Subject · Forwarded to ·
                  Signature
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
