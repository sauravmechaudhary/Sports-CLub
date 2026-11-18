// File formats for GET /admin/export in the mock API. A real backend produces the same
// files (see API.md, "Export").

/** Byte order mark: tells Excel the file is UTF-8, so ä, ö and å display correctly. */
const UTF8_BOM = "﻿";

// Spreadsheet apps run cells that start with these characters as formulas, which can be
// abused ("CSV injection"). Such text cells get a leading apostrophe.
const FORMULA_START = /^[=+\-@\t\r]/;

function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180 CSV with a header row, comma separators and CRLF line endings. */
export function toCsv(table) {
  const lines = [
    table.columns.map(csvCell).join(","),
    ...table.rows.map((row) =>
      table.columns.map((column) => csvCell(row[column] ?? null)).join(","),
    ),
  ];
  return `${UTF8_BOM}${lines.join("\r\n")}\r\n`;
}

/** { dataset, generatedAt, timeZone, count, items: [...] } with keys in column order. */
export function toJson(table, meta) {
  const items = table.rows.map((row) =>
    Object.fromEntries(
      table.columns.map((column) => [column, row[column] ?? null]),
    ),
  );
  return JSON.stringify({ ...meta, count: items.length, items }, null, 2);
}

// Control characters that XML 1.0 doesn't allow, even escaped.
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

function xmlEscape(value) {
  return String(value ?? "")
    .replace(INVALID_XML_CHARS, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * <ehmsExport dataset="members" generatedAt="…" timeZone="Europe/Helsinki" count="2">
 *   <member><id>…</id><firstName>…</firstName>…</member>
 * </ehmsExport>
 */
export function toXml(table, meta) {
  const attributes = { ...meta, count: table.rows.length };
  const attrText = Object.entries(attributes)
    .map(([key, value]) => `${key}="${xmlEscape(value)}"`)
    .join(" ");
  const items = table.rows.map((row) => {
    const fields = table.columns
      .map((column) => {
        const value = row[column];
        return value === null || value === undefined || value === ""
          ? `    <${column}/>`
          : `    <${column}>${xmlEscape(value)}</${column}>`;
      })
      .join("\n");
    return `  <${table.itemName}>\n${fields}\n  </${table.itemName}>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<ehmsExport ${attrText}>\n${items.join("\n")}\n</ehmsExport>\n`;
}
