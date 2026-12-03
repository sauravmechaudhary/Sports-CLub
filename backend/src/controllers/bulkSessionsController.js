const supabase = require("../config/supabase");
const { DateTime } = require("luxon");

const CLUB_TIME_ZONE = "Europe/Helsinki";

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function parseClubDate(value) {
    if (
        typeof value !== "string" ||
        !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value) ||
        value.startsWith("0000")
    ) {
        return null;
    }

    const date = DateTime.fromISO(value, {
        zone: CLUB_TIME_ZONE
    });

    return date.isValid && date.toISODate() === value
        ? date
        : null;
}

function isValidTime(value) {
    return typeof value === "string" &&
        /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value);
}

async function bulkAddSessions(req, res) {
    try {
        const {
            classGroupId,
            weekdays,
            startTime,
            endTime,
            from,
            to,
            instructorId
        } = req.body || {};

        const fieldErrors = {};

        // Validate class group.

        if (!isUuid(classGroupId)) {
            fieldErrors.classGroupId = ["required"];
        }

        // Validate weekdays.

        let normalizedWeekdays = [];

        if (
            !Array.isArray(weekdays) ||
            weekdays.length === 0
        ) {
            fieldErrors.weekdays = ["weekdayRequired"];
        } else if (
            weekdays.some(day =>
                !Number.isInteger(day) ||
                day < 1 ||
                day > 7
            )
        ) {
            fieldErrors.weekdays = ["invalid"];
        } else {
            normalizedWeekdays = [
                ...new Set(weekdays)
            ].sort((a, b) => a - b);
        }

        // Validate session times.

        if (!isValidTime(startTime)) {
            fieldErrors.startTime = ["time"];
        }

        if (!isValidTime(endTime)) {
            fieldErrors.endTime = ["time"];
        }

        if (
            isValidTime(startTime) &&
            isValidTime(endTime) &&
            endTime <= startTime
        ) {
            fieldErrors.endTime = ["endAfterStart"];
        }

        // Validate date range.

        const fromDate = parseClubDate(from);
        const toDate = parseClubDate(to);

        if (!fromDate) {
            fieldErrors.from = ["date"];
        }

        if (!toDate) {
            fieldErrors.to = ["date"];
        }

        if (fromDate && toDate) {
            const days = toDate
                .diff(fromDate, "days").days;

            if (days < 0) {
                fieldErrors.to = ["dateRange"];
            } else if (days > 365) {
                fieldErrors.to = ["rangeTooLong"];
            }
        }

        // Validate optional instructor.

        const normalizedInstructorId =
            instructorId === undefined ||
            instructorId === null ||
            instructorId === ""
                ? null
                : instructorId;

        if (
            normalizedInstructorId !== null &&
            !isUuid(normalizedInstructorId)
        ) {
            fieldErrors.instructorId = [
                "notGroupInstructor"
            ];
        }

        // Return validation errors before database changes.

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        // Execute the transactional database function.

        const { data, error } = await supabase.rpc(
            "bulk_add_group_sessions",
            {
                p_group_id: classGroupId,
                p_weekdays: normalizedWeekdays,
                p_start_time: startTime,
                p_end_time: endTime,
                p_from: from,
                p_to: to,
                p_instructor_id: normalizedInstructorId,
                p_actor_id: req.user.id
            }
        );

        if (error) {
            throw error;
        }

        // Translate database errors into API responses.

        if (data?.error) {
            if (data.error === "forbidden") {
                return res.status(403).json({
                    error: "forbidden"
                });
            }

            const validationErrors = {
                groupNotFound: {
                    classGroupId: ["required"]
                },
                weekdayRequired: {
                    weekdays: ["weekdayRequired"]
                },
                invalidWeekdays: {
                    weekdays: ["invalid"]
                },
                endAfterStart: {
                    endTime: ["endAfterStart"]
                },
                dateRange: {
                    to: ["dateRange"]
                },
                rangeTooLong: {
                    to: ["rangeTooLong"]
                },
                notGroupInstructor: {
                    instructorId: ["notGroupInstructor"]
                },
                invalidLocalTime: {
                    startTime: ["invalidLocalTime"],
                    endTime: ["invalidLocalTime"]
                },
                validation: {
                    startTime: ["time"],
                    endTime: ["time"]
                }
            };

            if (validationErrors[data.error]) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors:
                        validationErrors[data.error]
                });
            }

            throw new Error(
                `Unexpected bulk-add error: ${data.error}`
            );
        }

        // Verify the database response.

        if (
            !Number.isInteger(data?.created) ||
            !Number.isInteger(data?.skipped) ||
            data.created < 0 ||
            data.skipped < 0
        ) {
            throw new Error(
                "Invalid bulk session creation response"
            );
        }

        return res.status(200).json({
            created: data.created,
            skipped: data.skipped
        });

    } catch (error) {
        console.error(
            "Bulk session creation failed:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function bulkRemoveSessions(req, res) {
    try {
        const {
            classGroupId,
            weekdays,
            startTime,
            endTime,
            from,
            to,
            mode,
            endSchedule,
            dryRun = false
        } = req.body || {};

        const fieldErrors = {};

        // Normalize optional fields.

        const optional = value =>
            value === undefined ||
            value === null ||
            value === ""
                ? null
                : value;

        const groupId = optional(classGroupId);
        const normalizedStart = optional(startTime);
        const normalizedEnd = optional(endTime);
        const normalizedTo = optional(to);

        // Validate optional class group.

        if (
            groupId !== null &&
            !isUuid(groupId)
        ) {
            fieldErrors.classGroupId = ["invalid"];
        }

        // Validate weekdays.

        let normalizedWeekdays = [];

        if (
            !Array.isArray(weekdays) ||
            weekdays.length === 0
        ) {
            fieldErrors.weekdays = [
                "weekdayRequired"
            ];
        } else if (
            weekdays.some(day =>
                !Number.isInteger(day) ||
                day < 1 ||
                day > 7
            )
        ) {
            fieldErrors.weekdays = ["invalid"];
        } else {
            normalizedWeekdays = [
                ...new Set(weekdays)
            ].sort((a, b) => a - b);
        }

        // Validate optional times.

        if (
            normalizedStart !== null &&
            !isValidTime(normalizedStart)
        ) {
            fieldErrors.startTime = ["time"];
        }

        if (
            normalizedEnd !== null &&
            !isValidTime(normalizedEnd)
        ) {
            fieldErrors.endTime = ["time"];
        }

        if (
            isValidTime(normalizedStart) &&
            isValidTime(normalizedEnd) &&
            normalizedEnd <= normalizedStart
        ) {
            fieldErrors.endTime = [
                "endAfterStart"
            ];
        }

        // Validate date range.

        const fromDate = parseClubDate(from);

        const toDate = normalizedTo === null
            ? null
            : parseClubDate(normalizedTo);

        if (!fromDate) {
            fieldErrors.from = ["date"];
        }

        if (
            normalizedTo !== null &&
            !toDate
        ) {
            fieldErrors.to = ["date"];
        }

        if (
            fromDate &&
            toDate &&
            toDate < fromDate
        ) {
            fieldErrors.to = ["dateRange"];
        }

        // Validate removal mode.

        if (
            mode !== "delete" &&
            mode !== "cancel"
        ) {
            fieldErrors.mode = ["required"];
        }

        // Require actual boolean values.

        if (typeof endSchedule !== "boolean") {
            fieldErrors.endSchedule = ["invalid"];
        }

        if (typeof dryRun !== "boolean") {
            fieldErrors.dryRun = ["invalid"];
        }

        // Reject invalid requests before RPC execution.

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        // Execute transactional bulk removal.

        const { data, error } = await supabase.rpc(
            "bulk_remove_group_sessions",
            {
                p_group_id: groupId,
                p_weekdays: normalizedWeekdays,
                p_start_time: normalizedStart,
                p_end_time: normalizedEnd,
                p_from: from,
                p_to: normalizedTo,
                p_mode: mode,
                p_end_schedule: endSchedule,
                p_dry_run: dryRun,
                p_actor_id: req.user.id
            }
        );

        if (error) {
            throw error;
        }

        // Translate database errors.

        if (data?.error) {
            if (data.error === "forbidden") {
                return res.status(403).json({
                    error: "forbidden"
                });
            }

            if (
                data.error === "scheduleConflict"
            ) {
                return res.status(409).json({
                    error: "scheduleConflict"
                });
            }

            const validationErrors = {
                groupNotFound: {
                    classGroupId: ["invalid"]
                },
                weekdayRequired: {
                    weekdays: ["weekdayRequired"]
                },
                invalidWeekdays: {
                    weekdays: ["invalid"]
                },
                invalidMode: {
                    mode: ["required"]
                },
                endAfterStart: {
                    endTime: ["endAfterStart"]
                },
                dateRange: {
                    to: ["dateRange"]
                }
            };

            if (validationErrors[data.error]) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors:
                        validationErrors[data.error]
                });
            }

            if (data.error === "validation") {
                return res.status(422).json({
                    error: "validation"
                });
            }

            throw new Error(
                `Unexpected bulk-remove error: ${data.error}`
            );
        }

        // Verify RPC response.

        if (
            !Number.isInteger(data?.sessions) ||
            !Number.isInteger(data?.rules) ||
            data.sessions < 0 ||
            data.rules < 0
        ) {
            throw new Error(
                "Invalid bulk removal response"
            );
        }

        return res.status(200).json({
            sessions: data.sessions,
            rules: data.rules
        });

    } catch (error) {
        console.error(
            "Bulk session removal failed:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    bulkAddSessions,
    bulkRemoveSessions
};
