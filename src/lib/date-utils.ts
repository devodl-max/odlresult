/**
 * Utility to format and normalize Date of Birth inputs into standard YYYY-MM-DD strings.
 * Handles Excel serial date numbers (e.g. 37390 or "37390.22928240741"), DD/MM/YYYY, DD-MM-YYYY, and ISO date strings.
 */
export function formatDobValue(rawVal: any): string {
  // Blank stays blank: inventing a placeholder DOB would make that student's results guessable
  if (!rawVal) return '';
  const str = String(rawVal).trim();
  if (!str) return '';

  // 1. Check if numeric Excel serial number (e.g., 37390 or "37390.22928240741")
  const num = Number(str);
  if (!isNaN(num) && num > 1000 && num < 100000) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const dateMs = excelEpoch.getTime() + num * 86400 * 1000;
    const d = new Date(dateMs);
    if (!isNaN(d.getTime())) {
      const year = d.getUTCFullYear();
      const month = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }
  }

  // 2. Check if DD/MM/YYYY, DD-MM-YYYY or DD.MM.YYYY format
  if (/^\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4}$/.test(str)) {
    const parts = str.split(/[/.\-]/);
    if (parts.length === 3) {
      if (parts[0].length === 4) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
      }
      if (parts[2].length === 4) {
        return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
      }
    }
  }

  // 3. Fallback ISO Date parse
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getUTCFullYear();
    const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
    const day = String(parsed.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  return str;
}

/**
 * True for a real calendar date in YYYY-MM-DD form within a plausible birth-year range.
 */
export function isValidIsoDob(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return valid && year >= 1900 && date.getTime() <= Date.now();
}
