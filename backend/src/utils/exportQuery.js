const { DateTime } = require("luxon");

const CLUB_TIME_ZONE = "Europe/Helsinki";
const MAX_RANGE_DAYS = 366;

const EXPORT_DATASETS = Object.freeze([
    "members",
    "instructors",
    "admins",
    "classGroups",
    "enrollments",
    "sessions"
]);

const EXPORT_FORMATS = Object.freeze([
    "csv",
    "xml",
    "json"
]);

function parseDate(value) {
    if (
        typeof value !== "string" ||
        !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)
    ) {
        return null;
    }

    const date = DateTime.fromISO(value, {
        zone: CLUB_TIME_ZONE
    });

    if (
        !date.isValid ||
        date.year < 1 ||
        date.toISODate() !== value
    ) {
        return null;
    }

    return date.startOf("day");
}

function validateExportQuery(
    query,
    now = DateTime.now()
) {
    const fieldErrors = {};

    const dataset = query.dataset;
    const format = query.format;

    if (!EXPORT_DATASETS.includes(dataset)) {
        fieldErrors.dataset = ["invalid"];
    }

    if (!EXPORT_FORMATS.includes(format)) {
        fieldErrors.format = ["invalid"];
    }

    if (Object.keys(fieldErrors).length > 0) {
        return {
            valid: false,
            fieldErrors
        };
    }

    // Date filters only apply to session exports.
    if (dataset !== "sessions") {
        return {
            valid: true,
            dataset,
            format,
            from: null,
            to: null,
            startUtc: null,
            endUtc: null
        };
    }

    const hasFrom =
        query.from !== undefined &&
        query.from !== "";

    const hasTo =
        query.to !== undefined &&
        query.to !== "";

    const requestedFrom = hasFrom
        ? parseDate(query.from)
        : null;

    const requestedTo = hasTo
        ? parseDate(query.to)
        : null;

    if (hasFrom && !requestedFrom) {
        fieldErrors.from = ["date"];
    }

    if (hasTo && !requestedTo) {
        fieldErrors.to = ["date"];
    }

    if (Object.keys(fieldErrors).length > 0) {
        return {
            valid: false,
            fieldErrors
        };
    }

    const today = now.setZone(CLUB_TIME_ZONE);

    const start = requestedFrom ||
        today.startOf("month").startOf("day");

    const end = requestedTo ||
        start.endOf("month").startOf("day");

    if (end.toMillis() < start.toMillis()) {
        fieldErrors.to = ["dateRange"];
    } else {
        const startDate = DateTime.fromISO(
            start.toISODate(),
            { zone: "utc" }
        );

        const endDate = DateTime.fromISO(
            end.toISODate(),
            { zone: "utc" }
        );

        const days = endDate.diff(
            startDate,
            "days"
        ).days;

        if (days > MAX_RANGE_DAYS) {
            fieldErrors.to = ["rangeTooLong"];
        }
    }

    if (Object.keys(fieldErrors).length > 0) {
        return {
            valid: false,
            fieldErrors
        };
    }

    return {
        valid: true,
        dataset,
        format,
        from: start.toISODate(),
        to: end.toISODate(),
        startUtc: start.toUTC().toISO(),
        endUtc: end.plus({ days: 1 })
            .startOf("day")
            .toUTC()
            .toISO()
    };
}

module.exports = {
    CLUB_TIME_ZONE,
    MAX_RANGE_DAYS,
    EXPORT_DATASETS,
    EXPORT_FORMATS,
    validateExportQuery
};
