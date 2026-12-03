const UTF8_BOM = "\uFEFF";

const CONTENT_TYPES = Object.freeze({
    csv: "text/csv; charset=utf-8",
    xml: "application/xml; charset=utf-8",
    json: "application/json; charset=utf-8"
});

// Protect text cells against spreadsheet formula injection.
const FORMULA_START = /^(?:\s*[=+\-@]|[\t\r\n])/;

function csvCell(value) {
    if (value === null || value === undefined) {
        return "";
    }

    let text = String(value);

    if (
        typeof value === "string" &&
        FORMULA_START.test(text)
    ) {
        text = "'" + text;
    }

    return /[",\r\n]/.test(text)
        ? '"' + text.replaceAll('"', '""') + '"'
        : text;
}

function toCsv(table) {
    const lines = [
        table.columns.map(csvCell).join(","),
        ...table.rows.map((row) =>
            table.columns
                .map((column) => csvCell(row[column] ?? null))
                .join(",")
        )
    ];

    return UTF8_BOM + lines.join("\r\n") + "\r\n";
}

function toJson(table, meta) {
    const items = table.rows.map((row) =>
        Object.fromEntries(
            table.columns.map((column) => [
                column,
                row[column] ?? null
            ])
        )
    );

    return JSON.stringify({
        ...meta,
        count: items.length,
        items
    }, null, 2);
}

// Remove characters that are invalid in XML 1.0.
const INVALID_XML_CHARS =
    /[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

function xmlEscape(value) {
    return String(value ?? "")
        .replace(INVALID_XML_CHARS, "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function toXml(table, meta) {
    const attributes = {
        ...meta,
        count: table.rows.length
    };

    const attrText = Object.entries(attributes)
        .map(([key, value]) =>
            `${key}="${xmlEscape(value)}"`
        )
        .join(" ");

    const items = table.rows.map((row) => {
        const fields = table.columns.map((column) => {
            const value = row[column];

            if (
                value === null ||
                value === undefined ||
                value === ""
            ) {
                return `    <${column}/>`;
            }

            return `    <${column}>${xmlEscape(value)}</${column}>`;
        }).join("\n");

        return `  <${table.itemName}>\n${fields}\n  </${table.itemName}>`;
    });

    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        `<ehmsExport ${attrText}>\n` +
        items.join("\n") +
        "\n</ehmsExport>\n"
    );
}

module.exports = {
    CONTENT_TYPES,
    toCsv,
    toXml,
    toJson
};
