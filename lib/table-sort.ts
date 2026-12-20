export type SortDirection = 'asc' | 'desc';
export type SortValue = number | string | null;

const EMPTY = /^(?:n\/?a|-+|–|—|none|unknown|not available)$/i;
const UNITS = /[£$€¥₹₩₺₪฿]|\b(?:gbp|usd|eur|aed|sar|cad|aud|chf)\b|%|[x×]$/gi;
const NUMBER = /^([-+]?)(\d*\.?\d+)([kmb]?)$/i;
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const DATE_CELL = new RegExp(
  `^(?:\\d{4}-\\d{2}-\\d{2}|(?:[a-z]{3,9},?\\s+)?\\d{1,2}\\s+${MONTH}(?:\\s+\\d{4})?|${MONTH}\\s+\\d{1,2}(?:,?\\s+\\d{4})?)$`,
  'i'
);
const SCALE: Record<string, number> = { '': 1, k: 1e3, m: 1e6, b: 1e9 };
const TOTAL_ROW = /^(?:total|totals|grand total|overall|account total|all campaigns)\b/i;

/** Numeric value of a table cell ("£1,234.50", "0.4%", "3.4x", "1.2k", "18 Dec 2026"), else null. */
export function parseNumericCell(text: string): number | null {
  const value = text.trim().replace(/[\u2212\u2013](?=\s*[\d£$€])/g, '-');
  if (!value || EMPTY.test(value)) return null;
  const compact = value.replace(/(\d),(?=\d{3}\b)/g, '$1').replace(UNITS, '').replace(/\s+/g, '');
  const match = NUMBER.exec(compact);
  if (match) return (match[1] === '-' ? -1 : 1) * Number(match[2]) * SCALE[match[3].toLowerCase()];
  if (DATE_CELL.test(value)) {
    const time = Date.parse(/^\d{4}-/.test(value) ? `${value}T00:00:00Z` : value.replace(/^[a-z]{3,9},?\s+(?=\d)/i, ''));
    if (!Number.isNaN(time)) return time;
  }
  return null;
}

/**
 * Row order for a table sorted by one column. Numeric columns put the highest
 * value first for "desc"; text columns sort alphabetically. Empty values and
 * total rows always stay at the bottom, and ties keep their original order.
 */
export function sortedRowOrder(rows: string[][], column: number, direction: SortDirection): number[] {
  const cells = rows.map((row) => (row[column] ?? '').trim());
  const filled = cells.filter((cell) => cell && !EMPTY.test(cell));
  const numeric = filled.length > 0 && filled.filter((cell) => parseNumericCell(cell) !== null).length * 2 >= filled.length;
  const key = (index: number): SortValue => {
    const cell = cells[index];
    if (!cell || EMPTY.test(cell)) return null;
    return numeric ? parseNumericCell(cell) : cell;
  };
  const sign = direction === 'desc' ? -1 : 1;
  const isTotal = (index: number) => TOTAL_ROW.test((rows[index][0] ?? '').trim());

  return rows.map((_, index) => index).sort((a, b) => {
    const totalOrder = Number(isTotal(a)) - Number(isTotal(b));
    if (totalOrder) return totalOrder;
    const left = key(a);
    const right = key(b);
    if (left === null || right === null) return left === right ? a - b : left === null ? 1 : -1;
    const order = typeof left === 'number' && typeof right === 'number'
      ? left - right
      : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' });
    return order ? order * sign : a - b;
  });
}

/** The first-click direction: highest value first for numbers, A–Z for text. */
export function initialDirection(rows: string[][], column: number): SortDirection {
  const filled = rows.map((row) => (row[column] ?? '').trim()).filter((cell) => cell && !EMPTY.test(cell));
  const numeric = filled.length > 0 && filled.filter((cell) => parseNumericCell(cell) !== null).length * 2 >= filled.length;
  return numeric ? 'desc' : 'asc';
}
