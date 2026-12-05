const MAX_PREVIEW_ROWS = 101;
const MAX_PREVIEW_COLUMNS = 20;
const MAX_PREVIEW_CELL_LENGTH = 2_000;

export function parseCsvPreview(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let index = 0; index < csv.length && rows.length < MAX_PREVIEW_ROWS; index += 1) {
    const character = csv[index];

    if (character === '"') {
      if (inQuotes && csv[index + 1] === '"') {
        if (cell.length < MAX_PREVIEW_CELL_LENGTH) cell += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (character === ',' && !inQuotes) {
      if (row.length < MAX_PREVIEW_COLUMNS) row.push(cell);
      cell = '';
    } else if ((character === '\n' || character === '\r') && !inQuotes) {
      if (character === '\r' && csv[index + 1] === '\n') index += 1;
      if (row.length < MAX_PREVIEW_COLUMNS) row.push(cell);
      rows.push(row.slice(0, MAX_PREVIEW_COLUMNS));
      row = [];
      cell = '';
    } else {
      if (cell.length < MAX_PREVIEW_CELL_LENGTH) cell += character;
    }
  }

  if (rows.length < MAX_PREVIEW_ROWS && (cell.length > 0 || row.length > 0)) {
    if (row.length < MAX_PREVIEW_COLUMNS) row.push(cell);
    rows.push(row.slice(0, MAX_PREVIEW_COLUMNS));
  }

  return rows;
}