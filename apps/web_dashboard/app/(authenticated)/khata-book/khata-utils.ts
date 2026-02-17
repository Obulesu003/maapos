/**
 * Khata Book utility functions.
 * CSV export and other shared helpers.
 */

/**
 * Export data as a CSV file download.
 * Properly escapes cell values containing commas, quotes, or newlines.
 */
export function exportToCSV(
  headers: string[],
  rows: string[][],
  filename: string
) {
  const csvContent = [
    headers.join(','),
    ...rows.map((r) =>
      r
        .map((cell) => `"${(cell || '').replace(/"/g, '""')}"`)
        .join(',')
    ),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
