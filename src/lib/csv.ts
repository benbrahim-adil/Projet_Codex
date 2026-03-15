function escapeCsv(value: unknown) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, "\"\"")}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const lines: string[] = [];
  lines.push(headers.map(escapeCsv).join(","));
  for (const row of rows) {
    lines.push(row.map(escapeCsv).join(","));
  }
  return lines.join("\n");
}
