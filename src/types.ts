export type TranslationLanguage = 'English' | 'Tamil';

export type AppView = 'dashboard' | 'scanner' | 'review' | 'register' | 'settings';

export type FilterPreset = 'original' | 'enhanced-color' | 'enhanced-bw';

export interface ScannedPage {
  id: string;
  name: string;
  mimeType: string;
  isPdf: boolean;
  /** Original unedited base64 data URL (image or PDF) */
  originalDataUrl: string;
  /** Processed image data URL sent for OCR (same as original for PDF) */
  processedDataUrl: string;
  rotation: number; // 0, 90, 180, 270
  filter: FilterPreset;
  cropMarginPercent: number; // 0..18% inset auto-detected or adjusted
  sizeBytes: number;
}

export interface LetterAnalysisResult {
  detectedLanguage: string;
  letterDate: string;
  receivedDate: string;
  referenceNo: string;
  from: string;
  to: string;
  subjectOriginal: string;
  subjectTranslated: string;
  signature: string;
  originalText: string;
  translatedText: string;
  confidenceNotes: string[];
  lowConfidenceFields: string[];
  targetLanguage: TranslationLanguage;
}

export interface DraftLetterRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'registered';
  serialNo: string;
  letterDate: string;
  receivedDate: string;
  referenceNo: string;
  from: string;
  to: string;
  subjectOriginal: string;
  subject: string; // translated subject saved to Column F
  forwardedTo: string; // ALWAYS empty in Google Sheets
  signature: string;
  detectedLanguage: string;
  targetLanguage: TranslationLanguage;
  originalText: string;
  translatedText: string;
  confidenceNotes: string[];
  lowConfidenceFields: string[];
  /** Small thumbnail preview stored in memory / optionally omitted from localStorage if large */
  previewCount: number;
  previewMimeSummary: string;
  registeredRowNumber?: number;
  spreadsheetId?: string;
}

export interface SheetRowRecord {
  rowNumber: number; // 1-indexed sheet row (row 1 = headers, rows >= 2 = data)
  serialNo: string;
  letterDate: string;
  receivedDate: string;
  from: string;
  to: string;
  subject: string;
  forwardedTo: string;
  signature: string;
}

export interface ConnectedSheetConfig {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  sheetId: number;
  spreadsheetUrl: string;
  availableTabs: Array<{ title: string; sheetId: number }>;
  lastSyncedAt?: string;
}

export interface AppPreferences {
  defaultLanguage: TranslationLanguage;
  connectedSheet: ConnectedSheetConfig | null;
}
