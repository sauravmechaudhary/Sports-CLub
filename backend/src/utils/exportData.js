const supabase = require("../config/supabase");

const BATCH_SIZE = 500;

async function fetchAllRows(
    table,
    columns,
    applyFilters = (query) => query
) {
    const rows = [];
    let lastId = null;

    while (true) {
        let query = supabase
            .from(table)
            .select(columns);

        query = applyFilters(query);

        if (lastId !== null) {
            query = query.gt("id", lastId);
        }

        const { data, error } = await query
            .order("id", { ascending: true })
            .limit(BATCH_SIZE);

        if (error) {
            throw new Error(
                `Export database query failed: ${table}`,
                { cause: error }
            );
        }

        if (!Array.isArray(data)) {
            throw new Error(
                `Invalid export database response: ${table}`
            );
        }

        if (data.length === 0) {
            break;
        }

        const nextId = data[data.length - 1].id;

        if (
            typeof nextId !== "string" ||
            nextId === lastId
        ) {
            throw new Error(
                `Export pagination failed: ${table}`
            );
        }

        rows.push(...data);
        lastId = nextId;
    }

    return rows;
}

function indexById(rows) {
    return new Map(
        rows.map((row) => [row.id, row])
    );
}

function groupBy(rows, key) {
    const result = new Map();

    for (const row of rows) {
        const value = row[key];

        if (!result.has(value)) {
            result.set(value, []);
        }

        result.get(value).push(row);
    }

    return result;
}

function compareText(a, b) {
    return String(a ?? "").localeCompare(
        String(b ?? ""),
        "fi"
    );
}

function comparePeople(a, b) {
    return (
        compareText(a.last_name, b.last_name) ||
        compareText(a.first_name, b.first_name)
    );
}

function fullName(person) {
    return person
        ? `${person.first_name} ${person.last_name}`
        : null;
}

function formatTime(value) {
    return value == null
        ? null
        : String(value).slice(0, 5);
}

function formatTimestamp(value) {
    if (value == null) {
        return null;
    }

    return new Date(value).toISOString();
}

module.exports = {
    BATCH_SIZE,
    fetchAllRows,
    indexById,
    groupBy,
    compareText,
    comparePeople,
    fullName,
    formatTime,
    formatTimestamp
};
