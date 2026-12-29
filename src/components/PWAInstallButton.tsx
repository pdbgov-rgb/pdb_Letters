import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'full') {
      return (
        <p className="text-sm text-[#52605A]">
          App is installed and running in standalone mobile mode.
        </p>
      );
    }
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={
          variant === 'full'
            ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#144233] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] whitespace-nowrap cursor-pointer'
            : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFE4E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#144233] transition-colors hover:bg-[#F1F4F1] whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Install App</span>
      </button>
    );
  }

  if (variant === 'full' || isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            variant === 'full'
              ? 'inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#144233] bg-white px-5 py-2.5 text-sm font-semibold text-[#144233] transition-colors hover:bg-[#F1F4F1] whitespace-nowrap cursor-pointer'
              : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFE4E0] bg-white px-3 py-1.5 text-xs font-semibold text-[#144233] transition-colors hover:bg-[#F1F4F1] whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Smartphone className="h-4 w-4 shrink-0" />
          <span>Install on Phone</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-[#18201D]">Install PDB Letter Register</h3>
                  <p className="mt-1 text-sm text-[#52605A]">
                    Add this app to your home screen for one-tap camera scanning.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#F1F4F1] cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-4 text-sm text-[#18201D]">
                <div className="border-t border-[#DFE4E0] pt-4">
                  <p className="font-semibold text-[#144233]">Android (Google Chrome)</p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[#52605A]">
                    <li>Open this app link in Chrome on your Android phone.</li>
                    <li>Tap the three-dot menu icon in the top-right corner.</li>
                    <li>Tap Add to Home screen or Install app, then confirm.</li>
                  </ol>
                </div>

                <div className="border-t border-[#DFE4E0] pt-4">
                  <p className="font-semibold text-[#144233]">iPhone / iPad (Safari)</p>
                  <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-[#52605A]">
                    <li>Open this app link in Safari.</li>
                    <li>Tap the Share icon at the bottom of the screen.</li>
                    <li>Scroll down and tap Add to Home Screen, then tap Add.</li>
                  </ol>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-6 min-h-[44px] w-full rounded-xl bg-[#144233] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
