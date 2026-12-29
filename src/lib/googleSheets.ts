import { ConnectedSheetConfig, SheetRowRecord } from '../types';

const SHEETS_API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const PDB_HEADERS = [
  'Serial No',
  'Letter Date',
  'Received Date',
  'From',
  'To',
  'Subject',
  'Forwarded to',
  'Signature',
] as const;

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function escapeSheetName(sheetName: string): string {
  return `'${sheetName.replace(/'/g, "''")}'`;
}

async function sheetsFetch(url: string, accessToken: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Google Sheets request failed (${res.status}).`;
    try {
      const body = await res.json();
      if (body?.error?.message) {
        message = body.error.message;
      }
    } catch {
      // ignore JSON parse failure
    }
    throw new SheetsApiError(res.status, message);
  }

  return res.json();
}

export async function createPdbSpreadsheet(
  accessToken: string,
  title = 'PDB Incoming Letter Register'
): Promise<ConnectedSheetConfig> {
  const payload = {
    properties: {
      title,
      locale: 'en_GB',
    },
    sheets: [
      {
        properties: {
          title: 'Letter Register',
          gridProperties: {
            rowCount: 1000,
            columnCount: 8,
            frozenRowCount: 1,
          },
        },
      },
    ],
  };

  const created = await sheetsFetch(SHEETS_API_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const spreadsheetId: string = created.spreadsheetId;
  const firstSheet = created.sheets[0].properties;
  const sheetName: string = firstSheet.title;
  const sheetId: number = firstSheet.sheetId;

  // Write official header row A1:H1
  await writeHeaderRow(accessToken, spreadsheetId, sheetName);

  // Apply clean institutional formatting (bold dark green header, white text, column widths)
  const columnWidths = [100, 120, 125, 250, 220, 320, 160, 190];
  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: 8,
            },
            cell: {
              userEnteredFormat: {
                backgroundColor: { red: 0.078, green: 0.259, blue: 0.2 },
                textFormat: {
                  foregroundColor: { red: 1, green: 1, blue: 1 },
                  bold: true,
                  fontSize: 10,
                },
                horizontalAlignment: 'LEFT',
                verticalAlignment: 'MIDDLE',
                wrapStrategy: 'WRAP',
                padding: { top: 8, bottom: 8, left: 8, right: 8 },
              },
            },
            fields:
              'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment,wrapStrategy,padding)',
          },
        },
        {
          repeatCell: {
            range: {
              sheetId,
              startRowIndex: 1,
              endRowIndex: 1000,
              startColumnIndex: 0,
              endColumnIndex: 8,
            },
            cell: {
              userEnteredFormat: {
                verticalAlignment: 'TOP',
                wrapStrategy: 'WRAP',
              },
            },
            fields: 'userEnteredFormat(verticalAlignment,wrapStrategy)',
          },
        },
        ...columnWidths.map((pixelSize, index) => ({
          updateDimensionProperties: {
            range: {
              sheetId,
              dimension: 'COLUMNS',
              startIndex: index,
              endIndex: index + 1,
            },
            properties: { pixelSize },
            fields: 'pixelSize',
          },
        })),
        {
          updateDimensionProperties: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: 0,
              endIndex: 1,
            },
            properties: { pixelSize: 40 },
            fields: 'pixelSize',
          },
        },
      ],
    }),
  });

  return {
    spreadsheetId,
    title: created.properties.title,
    sheetName,
    sheetId,
    spreadsheetUrl:
      created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    availableTabs: [{ title: sheetName, sheetId }],
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function connectExistingSpreadsheet(
  accessToken: string,
  spreadsheetIdOrUrl: string,
  preferredSheetName?: string
): Promise<ConnectedSheetConfig> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new SheetsApiError(
      400,
      'Invalid Google Sheet link or ID. Paste the full Google Sheets URL or the spreadsheet ID.'
    );
  }

  const metadata = await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)`,
    accessToken
  );

  const tabs: Array<{ title: string; sheetId: number }> = (metadata.sheets || []).map(
    (s: { properties: { title: string; sheetId: number } }) => ({
      title: s.properties.title,
      sheetId: s.properties.sheetId,
    })
  );

  if (tabs.length === 0) {
    throw new SheetsApiError(400, 'This spreadsheet does not contain any sheet tabs.');
  }

  const selectedTab =
    tabs.find((t) => t.title === preferredSheetName) ||
    tabs.find((t) => t.title.toLowerCase().includes('register')) ||
    tabs[0];

  return {
    spreadsheetId: metadata.spreadsheetId,
    title: metadata.properties?.title || 'Google Sheet',
    sheetName: selectedTab.title,
    sheetId: selectedTab.sheetId,
    spreadsheetUrl:
      metadata.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    availableTabs: tabs,
    lastSyncedAt: new Date().toISOString(),
  };
}

export async function writeHeaderRow(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string
): Promise<void> {
  const range = encodeURIComponent(`${escapeSheetName(sheetName)}!A1:H1`);
  await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${range}?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [PDB_HEADERS],
      }),
    }
  );
}

export async function fetchSheetRows(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string
): Promise<{ headers: string[]; rows: SheetRowRecord[] }> {
  const range = encodeURIComponent(`${escapeSheetName(sheetName)}!A1:H`);
  const data = await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${range}?valueRenderOption=FORMATTED_VALUE`,
    accessToken
  );

  const values: string[][] = Array.isArray(data.values) ? data.values : [];
  if (values.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = values[0] || [];
  const rows: SheetRowRecord[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i] || [];
    const hasAnyValue = row.some((cell) => String(cell || '').trim().length > 0);
    if (!hasAnyValue) continue;
    rows.push({
      rowNumber: i + 1,
      serialNo: String(row[0] ?? '').trim(),
      letterDate: String(row[1] ?? '').trim(),
      receivedDate: String(row[2] ?? '').trim(),
      from: String(row[3] ?? '').trim(),
      to: String(row[4] ?? '').trim(),
      subject: String(row[5] ?? '').trim(),
      forwardedTo: String(row[6] ?? '').trim(),
      signature: String(row[7] ?? '').trim(),
    });
  }

  return { headers, rows };
}

export function computeNextSerialNo(rows: SheetRowRecord[]): string {
  let maxNum = 0;
  let padWidth = 3;

  for (const row of rows) {
    const match = row.serialNo.match(/(\d+)/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > maxNum) {
        maxNum = parsed;
        if (match[1].length >= 3) {
          padWidth = match[1].length;
        }
      }
    }
  }

  const next = maxNum + 1;
  return String(next).padStart(padWidth, '0');
}

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\u0B80-\u0BFF\u0D80-\u0DFF]+/g, ' ').trim();
}

export function findPossibleDuplicate(
  rows: SheetRowRecord[],
  candidate: { letterDate: string; from: string; subject: string; serialNo: string }
): SheetRowRecord | null {
  const normFrom = normalizeText(candidate.from);
  const normSubject = normalizeText(candidate.subject);
  const normDate = candidate.letterDate.trim();
  const normSerial = candidate.serialNo.trim();

  for (const row of rows) {
    // Exact serial number clash
    if (normSerial && row.serialNo.trim() === normSerial) {
      return row;
    }
    const rowFrom = normalizeText(row.from);
    const rowSubject = normalizeText(row.subject);
    const rowDate = row.letterDate.trim();

    if (
      normSubject.length >= 8 &&
      rowSubject === normSubject &&
      ((normDate && rowDate === normDate) || (normFrom.length >= 6 && rowFrom === normFrom))
    ) {
      return row;
    }
  }

  return null;
}

export async function appendLetterRow(
  accessToken: string,
  spreadsheetId: string,
  sheetName: string,
  entry: {
    serialNo: string;
    letterDate: string;
    receivedDate: string;
    from: string;
    to: string;
    subject: string;
    signature: string;
  }
): Promise<{ updatedRange: string; rowNumber?: number }> {
  // Ensure header row exists on blank sheets before appending
  const { headers } = await fetchSheetRows(accessToken, spreadsheetId, sheetName);
  if (headers.length === 0) {
    await writeHeaderRow(accessToken, spreadsheetId, sheetName);
  }

  // Strictly enforce Forwarded to = "" (Column G) and RAW input so DD/MM/YYYY and Tamil Unicode are preserved verbatim
  const rowValues = [
    entry.serialNo.trim(),
    entry.letterDate.trim(),
    entry.receivedDate.trim(),
    entry.from.trim(),
    entry.to.trim(),
    entry.subject.trim(),
    '', // Column G: Forwarded to — ALWAYS blank for manual entry
    entry.signature.trim(),
  ];

  const range = encodeURIComponent(`${escapeSheetName(sheetName)}!A:H`);
  const result = await sheetsFetch(
    `${SHEETS_API_BASE}/${spreadsheetId}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );

  const updatedRange: string = result?.updates?.updatedRange || '';
  const rowMatch = updatedRange.match(/!A(\d+):/);
  return {
    updatedRange,
    rowNumber: rowMatch ? parseInt(rowMatch[1], 10) : undefined,
  };
}

export async function deleteLetterRow(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  if (rowNumber < 2) {
    throw new SheetsApiError(400, 'The header row cannot be deleted.');
  }

  await sheetsFetch(`${SHEETS_API_BASE}/${spreadsheetId}:batchUpdate`, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });
}
