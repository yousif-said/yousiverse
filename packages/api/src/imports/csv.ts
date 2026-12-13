export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  const endRow = () => {
    row.push(field);
    field = "";

    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };

  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[index + 1] === '"') {
        field += '"';
        index++;
      } else quoted = false;
    } else if (char === '"' && field === "") quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") endRow();
    else if (char !== "\r") field += char;
  }
  if (field !== "" || row.length > 0) endRow();
  return rows;
}

export type CsvRecord = Record<string, string>;

export function readTable(text: string): { columns: string[]; records: CsvRecord[] } {
  const [header = [], ...rows] = parseCsv(text.replace(/^﻿/, ""));
  const columns = header.map((name) => name.trim().toLowerCase());
  const records = rows.map((row) =>
    Object.fromEntries(columns.map((column, index) => [column, (row[index] ?? "").trim()])),
  );
  return { columns, records };
}

export function cell(record: CsvRecord, ...columns: string[]): string | null {
  for (const column of columns) {
    const value = record[column];
    if (value) return value;
  }
  return null;
}
