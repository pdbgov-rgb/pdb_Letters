import { AppPreferences, DraftLetterRecord } from '../types';

const PREFS_KEY = 'pdb_register_preferences_v1';
const HISTORY_KEY = 'pdb_register_history_v1';

const DEFAULT_PREFS: AppPreferences = {
  defaultLanguage: 'English',
  connectedSheet: null,
};

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return {
      defaultLanguage: parsed.defaultLanguage === 'Tamil' ? 'Tamil' : 'English',
      connectedSheet: parsed.connectedSheet || null,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota failures
  }
}

export function loadHistory(): DraftLetterRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: DraftLetterRecord[]): void {
  try {
    // Keep last 40 local activity entries
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore storage quota failures
  }
}

export function upsertHistoryItem(item: DraftLetterRecord): DraftLetterRecord[] {
  const current = loadHistory();
  const idx = current.findIndex((x) => x.id === item.id);
  const next =
    idx >= 0
      ? current.map((x, i) => (i === idx ? item : x))
      : [item, ...current];
  saveHistory(next);
  return next;
}

export function removeHistoryItem(id: string): DraftLetterRecord[] {
  const next = loadHistory().filter((x) => x.id !== id);
  saveHistory(next);
  return next;
}
