// CSV export helper with OWASP spreadsheet formula-injection sanitization
// matching src/lib/services/reportService.ts (sanitizeCsvCell).

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value).replace(/"/g, '""');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `"'${str}"`;
  }
  return `"${str}"`;
}

export function buildCsvString(
  columns: string[],
  rows: Array<Array<string | number | null | undefined>>
): string {
  const headerLine = columns.map(sanitizeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(sanitizeCsvCell).join(','));
  return [headerLine, ...dataLines].join('\n');
}

export function downloadCsvFile(
  filename: string,
  columns: string[],
  rows: Array<Array<string | number | null | undefined>>
): void {
  const csv = buildCsvString(columns, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
