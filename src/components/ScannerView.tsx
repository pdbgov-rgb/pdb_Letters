import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FileText,
  FlaskConical,
  Loader2,
  Plus,
  RotateCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FilterPreset, ScannedPage, TranslationLanguage } from '../types';
import {
  createScannedPageFromDataUrl,
  createScannedPageFromFile,
  processImagePage,
} from '../lib/imageProcessor';
import { generateSampleOfficialLetterDataUrl } from '../lib/sampleLetter';

interface ScannerViewProps {
  pages: ScannedPage[];
  setPages: React.Dispatch<React.SetStateAction<ScannedPage[]>>;
  targetLanguage: TranslationLanguage;
  setTargetLanguage: (lang: TranslationLanguage) => void;
  isAnalyzing: boolean;
  analyzeError: string | null;
  onAnalyze: () => void;
  initialOpenMode?: 'camera' | 'upload' | null;
  onClearInitialMode?: () => void;
}

const FILTER_OPTIONS: Array<{ id: FilterPreset; label: string }> = [
  { id: 'original', label: 'Original' },
  { id: 'enhanced-color', label: 'Crisp Color' },
  { id: 'enhanced-bw', label: 'High Contrast B&W' },
];

export const ScannerView: React.FC<ScannerViewProps> = ({
  pages,
  setPages,
  targetLanguage,
  setTargetLanguage,
  isAnalyzing,
  analyzeError,
  onAnalyze,
  initialOpenMode,
  onClearInitialMode,
}) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selectedPageId, setSelectedPageId] = useState<string | null>(null);
  const [isProcessingFiles, setIsProcessingFiles] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setLocalError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Live camera preview is not available in this browser. Tap "Capture Photo" to use your phone camera directly.'
      );
      nativeCameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1440 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        'Camera permission was denied or unavailable. Use "Capture Photo" or "Upload Document" instead.'
      );
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!initialOpenMode) return;
    if (initialOpenMode === 'camera') {
      startCamera();
    } else if (initialOpenMode === 'upload') {
      uploadInputRef.current?.click();
    }
    onClearInitialMode?.();
  }, [initialOpenMode, startCamera, onClearInitialMode]);

  useEffect(() => {
    if (pages.length > 0 && (!selectedPageId || !pages.some((p) => p.id === selectedPageId))) {
      setSelectedPageId(pages[0].id);
    }
    if (pages.length === 0) {
      setSelectedPageId(null);
    }
  }, [pages, selectedPageId]);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setIsProcessingFiles(true);
    setLocalError(null);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const newPage = await createScannedPageFromDataUrl(
        dataUrl,
        `Page ${pages.length + 1}`
      );
      setPages((prev) => [...prev, newPage]);
      setSelectedPageId(newPage.id);
      stopCamera();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to capture image.');
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setIsProcessingFiles(true);
    setLocalError(null);
    try {
      const added: ScannedPage[] = [];
      for (const file of Array.from(fileList)) {
        if (file.size > 16 * 1024 * 1024) {
          throw new Error(`"${file.name}" is larger than 16 MB. Please use a smaller scan or PDF.`);
        }
        const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
        const isImage = file.type.startsWith('image/');
        if (!isPdf && !isImage) {
          throw new Error(`"${file.name}" is not a supported image or PDF file.`);
        }
        const page = await createScannedPageFromFile(file);
        added.push(page);
      }
      setPages((prev) => {
        const next = [...prev, ...added].slice(0, 10);
        return next;
      });
      if (added[0]) setSelectedPageId(added[0].id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not load document.');
    } finally {
      setIsProcessingFiles(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
      if (nativeCameraInputRef.current) nativeCameraInputRef.current.value = '';
    }
  };

  const handleRotatePage = async (pageId: string) => {
    const target = pages.find((p) => p.id === pageId);
    if (!target || target.isPdf) return;
    const nextRotation = (target.rotation + 90) % 360;
    const processed = await processImagePage(
      target.originalDataUrl,
      nextRotation,
      target.filter,
      target.cropMarginPercent
    );
    setPages((prev) =>
      prev.map((p) =>
        p.id === pageId ? { ...p, rotation: nextRotation, processedDataUrl: processed } : p
      )
    );
  };

  const handleFilterChange = async (pageId: string, nextFilter: FilterPreset) => {
    const target = pages.find((p) => p.id === pageId);
    if (!target || target.isPdf) return;
    const processed = await processImagePage(
      target.originalDataUrl,
      target.rotation,
      nextFilter,
      target.cropMarginPercent
    );
    setPages((prev) =>
      prev.map((p) =>
        p.id === pageId ? { ...p, filter: nextFilter, processedDataUrl: processed } : p
      )
    );
  };

  const handleCropMarginChange = async (pageId: string, nextMargin: number) => {
    const target = pages.find((p) => p.id === pageId);
    if (!target || target.isPdf) return;
    const processed = await processImagePage(
      target.originalDataUrl,
      target.rotation,
      target.filter,
      nextMargin
    );
    setPages((prev) =>
      prev.map((p) =>
        p.id === pageId ? { ...p, cropMarginPercent: nextMargin, processedDataUrl: processed } : p
      )
    );
  };

  const handleRemovePage = (pageId: string) => {
    setPages((prev) => prev.filter((p) => p.id !== pageId));
  };

  const handleLoadSampleLetter = async () => {
    setIsProcessingFiles(true);
    setLocalError(null);
    try {
      const sampleUrl = generateSampleOfficialLetterDataUrl();
      if (!sampleUrl) throw new Error('Unable to generate sample letter.');
      const page = await createScannedPageFromDataUrl(
        sampleUrl,
        'Sample Tamil Official Letter.png',
        'original'
      );
      setPages([page]);
      setSelectedPageId(page.id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to load sample letter.');
    } finally {
      setIsProcessingFiles(false);
    }
  };

  const selectedPage = pages.find((p) => p.id === selectedPageId) || pages[0] || null;

  return (
    <div className="space-y-6 pb-8">
      {/* Header row + language segmented selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#18201D]">
            Scan Official Letter
          </h1>
          <p className="mt-1 text-sm text-[#52605A]">
            Capture one or more pages, or upload a PDF. Original language is detected automatically.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-[#52605A] whitespace-nowrap">Translate to</span>
          <div className="inline-flex rounded-xl border border-[#DFE4E0] bg-white p-1">
            {(['English', 'Tamil'] as TranslationLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setTargetLanguage(lang)}
                className={`min-h-[34px] rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  targetLanguage === lang
                    ? 'bg-[#144233] text-white'
                    : 'text-[#52605A] hover:text-[#18201D]'
                }`}
              >
                {lang === 'Tamil' ? 'தமிழ் (Tamil)' : 'English'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hidden inputs for file upload & native phone camera fallback */}
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/*,application/pdf"
        multiple
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />
      <input
        ref={nativeCameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFilesSelected(e.target.files)}
      />

      {/* Active Camera Viewfinder */}
      {cameraActive && (
        <div className="overflow-hidden rounded-2xl border border-[#144233] bg-[#0B1410]">
          <div className="relative aspect-[3/4] max-h-[65vh] w-full sm:aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className="h-full w-full object-cover"
            />
            {/* Document frame guide overlay */}
            <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-white/75 shadow-[0_0_0_9999px_rgba(0,0,0,0.32)]">
              <div className="absolute -top-0.5 -left-0.5 h-6 w-6 rounded-tl-xl border-t-4 border-l-4 border-[#C5A059]" />
              <div className="absolute -top-0.5 -right-0.5 h-6 w-6 rounded-tr-xl border-t-4 border-r-4 border-[#C5A059]" />
              <div className="absolute -bottom-0.5 -left-0.5 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-[#C5A059]" />
              <div className="absolute -bottom-0.5 -right-0.5 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-[#C5A059]" />
              <div className="absolute inset-x-0 bottom-3 text-center">
                <span className="rounded-md bg-black/60 px-2.5 py-1 text-xs font-medium text-white">
                  Align full letter and PDB received stamp inside frame
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 bg-[#101B16] px-5 py-4">
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-medium text-white/90 hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
              Close
            </button>
            <button
              type="button"
              onClick={handleCaptureFrame}
              disabled={isProcessingFiles}
              aria-label="Capture document photo"
              className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-[#144233] text-white transition-transform active:scale-95 cursor-pointer"
            >
              <span className="h-11 w-11 rounded-full bg-white" />
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                nativeCameraInputRef.current?.click();
              }}
              className="inline-flex min-h-[44px] items-center rounded-xl px-3 text-xs font-medium text-[#E7D3A3] hover:bg-white/10 whitespace-nowrap cursor-pointer"
            >
              Phone App
            </button>
          </div>
        </div>
      )}

      {/* Alerts */}
      {(cameraError || localError || analyzeError) && (
        <div
          role="alert"
          className="rounded-xl border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-sm text-[#8B2222]"
        >
          {analyzeError || localError || cameraError}
        </div>
      )}

      {/* Empty state / capture launcher */}
      {!cameraActive && pages.length === 0 && (
        <div className="rounded-2xl border border-[#DFE4E0] bg-white p-6 sm:p-10">
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EEF3F0] text-[#144233]">
              <Camera className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#18201D]">
              Ready to scan incoming correspondence
            </h2>
            <p className="mt-1.5 text-sm text-[#52605A]">
              Keep the full letter flat in good daylight, making sure the PDB date-received stamp
              and signature are visible. Multi-page letters and PDF files are supported.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={startCamera}
                disabled={isProcessingFiles}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#144233] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] cursor-pointer"
              >
                <Camera className="h-4 w-4" />
                Open Camera
              </button>
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                disabled={isProcessingFiles}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#DFE4E0] bg-white px-5 py-3 text-sm font-semibold text-[#18201D] transition-colors hover:bg-[#F6F7F4] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                Upload PDF or Image
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-[#DFE4E0] pt-5 text-xs">
              <button
                type="button"
                onClick={() => nativeCameraInputRef.current?.click()}
                className="font-medium text-[#144233] underline-offset-4 hover:underline cursor-pointer"
              >
                Use native phone camera app
              </button>
              <span aria-hidden="true" className="text-[#C9D1CD]">
                ·
              </span>
              <button
                type="button"
                onClick={handleLoadSampleLetter}
                disabled={isProcessingFiles}
                className="inline-flex items-center gap-1.5 font-medium text-[#9E7B33] underline-offset-4 hover:underline cursor-pointer"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                Test with sample Tamil official letter
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Multi-page editor workspace */}
      {!cameraActive && pages.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Active Page Preview */}
          <div className="lg:col-span-8">
            <div className="overflow-hidden rounded-2xl border border-[#DFE4E0] bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE4E0] px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#18201D]">
                    {selectedPage?.name}
                  </p>
                  <p className="text-xs text-[#52605A]">
                    Page {pages.findIndex((p) => p.id === selectedPage?.id) + 1} of {pages.length}
                    {selectedPage?.isPdf ? ' · PDF Document' : ` · ${(selectedPage?.sizeBytes || 0) > 1024 ? Math.round((selectedPage?.sizeBytes || 0) / 1024) + ' KB' : ''}`}
                  </p>
                </div>

                {selectedPage && !selectedPage.isPdf && (
                  <button
                    type="button"
                    onClick={() => handleRotatePage(selectedPage.id)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    Rotate 90°
                  </button>
                )}
              </div>

              <div className="flex min-h-[340px] max-h-[58vh] items-center justify-center overflow-auto bg-[#E8ECE9] p-4">
                {selectedPage?.isPdf ? (
                  <div className="flex flex-col items-center justify-center rounded-xl bg-white p-8 text-center shadow-xs">
                    <FileText className="h-12 w-12 text-[#144233]" />
                    <p className="mt-3 text-sm font-semibold text-[#18201D]">{selectedPage.name}</p>
                    <p className="mt-1 text-xs text-[#52605A]">
                      PDF ready for multi-page OCR, language detection, and field extraction (
                      {Math.max(1, Math.round(selectedPage.sizeBytes / 1024))} KB).
                    </p>
                  </div>
                ) : (
                  <img
                    src={selectedPage?.processedDataUrl}
                    alt={selectedPage?.name || 'Scanned letter preview'}
                    className="max-h-[52vh] w-auto rounded-md object-contain shadow-sm"
                  />
                )}
              </div>

              {selectedPage && !selectedPage.isPdf && (
                <div className="flex flex-col gap-4 border-t border-[#DFE4E0] px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleFilterChange(selectedPage.id, opt.id)}
                        className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          selectedPage.filter === opt.id
                            ? 'bg-[#144233] text-white'
                            : 'bg-[#F1F4F1] text-[#52605A] hover:text-[#18201D]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <label className="flex items-center gap-3 text-xs font-medium text-[#52605A]">
                    <span className="whitespace-nowrap">Edge crop: {selectedPage.cropMarginPercent}%</span>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={1}
                      value={selectedPage.cropMarginPercent}
                      onChange={(e) =>
                        handleCropMarginChange(selectedPage.id, Number(e.target.value))
                      }
                      className="h-2 w-28 accent-[#144233] cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Page Queue + Analyze Action */}
          <div className="flex flex-col gap-4 lg:col-span-4">
            <div className="rounded-2xl border border-[#DFE4E0] bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#18201D]">
                  Attached Pages ({pages.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setPages([])}
                  className="text-xs font-medium text-[#A62B2B] hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {pages.map((page, index) => {
                  const isActive = page.id === selectedPage?.id;
                  return (
                    <div
                      key={page.id}
                      onClick={() => setSelectedPageId(page.id)}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2 transition-colors ${
                        isActive
                          ? 'border-[#144233] bg-[#F2F6F4]'
                          : 'border-[#DFE4E0] bg-white hover:bg-[#F9FAF8]'
                      }`}
                    >
                      {page.isPdf ? (
                        <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-[#EEF3F0] text-[#144233]">
                          <FileText className="h-5 w-5" />
                        </div>
                      ) : (
                        <img
                          src={page.processedDataUrl}
                          alt={`Page ${index + 1}`}
                          className="h-12 w-10 shrink-0 rounded-md border border-[#DFE4E0] object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#18201D]">
                          Page {index + 1} · {page.name}
                        </p>
                        <p className="text-[11px] text-[#52605A]">
                          {page.isPdf ? 'PDF document' : page.filter.replace('-', ' ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemovePage(page.id);
                        }}
                        aria-label={`Remove page ${index + 1}`}
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#52605A] hover:bg-[#FDF2F2] hover:text-[#A62B2B] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>

              {pages.length < 10 && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Add Scan
                  </button>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFE4E0] bg-white px-3 text-xs font-semibold text-[#18201D] hover:bg-[#F6F7F4] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add File
                  </button>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#DFE4E0] bg-white p-4">
              <p className="text-xs leading-relaxed text-[#52605A]">
                AI will detect the original language, extract all 8 letter register fields, separate
                the Letter Date from the PDB Received Date stamp, and translate the full letter into{' '}
                <strong className="text-[#18201D]">{targetLanguage}</strong>. Nothing is registered
                until you review and confirm.
              </p>

              <button
                type="button"
                onClick={onAnalyze}
                disabled={isAnalyzing || isProcessingFiles}
                className="mt-4 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#144233] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0F3327] disabled:opacity-65 cursor-pointer"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reading & Translating...
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Extract & Translate ({targetLanguage})
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
