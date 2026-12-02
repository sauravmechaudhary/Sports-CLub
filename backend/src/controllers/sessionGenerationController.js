const supabase = require("../config/supabase");

function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function isValidDate(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        value.startsWith("0000-")
    ) {
        return false;
    }

    const date = new Date(value + "T00:00:00Z");

    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
}

async function generateSessions(req, res) {
    try {
        const { id } = req.params;
        const { from, to } = req.body || {};

        if (!isUuid(id)) {
            return res.status(400).json({
                error: "validation"
            });
        }

        const fieldErrors = {};

        if (!isValidDate(from)) {
            fieldErrors.from = ["date"];
        }

        if (!isValidDate(to)) {
            fieldErrors.to = ["date"];
        }

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        if (to < from) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    to: ["dateRange"]
                }
            });
        }

        const days =
            (Date.parse(to) - Date.parse(from)) /
            86400000 + 1;

        if (days > 366) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    to: ["rangeTooLong"]
                }
            });
        }

        // Execute the protected database function
        const { data, error } = await supabase.rpc(
            "generate_group_sessions",
            {
                p_group_id: id,
                p_from: from,
                p_to: to,
                p_actor_id: req.user.id
            }
        );

        if (error) throw error;

        if (data?.error) {
            switch (data.error) {
                case "forbidden":
                    return res.status(403).json({
                        error: "forbidden"
                    });

                case "notFound":
                    return res.status(404).json({
                        error: "notFound"
                    });

                case "noSchedule":
                    return res.status(409).json({
                        error: "noSchedule"
                    });

                case "dateRange":
                case "rangeTooLong":
                    return res.status(422).json({
                        error: "validation",
                        fieldErrors: {
                            to: [data.error]
                        }
                    });

                default:
                    throw new Error(
                        "Unexpected generation error"
                    );
            }
        }

        if (
            !Number.isInteger(data?.created) ||
            !Number.isInteger(data?.skipped) ||
            data.created < 0 ||
            data.skipped < 0
        ) {
            throw new Error(
                "Invalid session generation response"
            );
        }

        return res.status(200).json({
            created: data.created,
            skipped: data.skipped
        });

    } catch (error) {
        console.error(
            "Generate sessions error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    generateSessions
};
