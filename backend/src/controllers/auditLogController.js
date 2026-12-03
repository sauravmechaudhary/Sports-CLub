const supabase = require("../config/supabase");

const AUDIT_PAGE_SIZE = 50;

async function listAuditLog(req, res) {
    try {
        const page = Math.max(
            1,
            Number.parseInt(req.query.page, 10) || 1
        );

        const from = (page - 1) * AUDIT_PAGE_SIZE;
        const to = from + AUDIT_PAGE_SIZE - 1;

        if (
            !Number.isSafeInteger(from) ||
            to > 2147483647
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    page: ["invalid"]
                }
            });
        }

        const { data: entries, count, error } =
            await supabase
                .from("audit_logs")
                .select(
                    "id, actor_id, action, entity_type, entity_id, details, created_at",
                    { count: "exact" }
                )
                .order("created_at", { ascending: false })
                .order("id", { ascending: false })
                .range(from, to);

        // PostgREST rejects offsets beyond the available rows.
        // Match the mock API by returning an empty page.
        if (error && error.code === "PGRST103") {
            const {
                count: actualTotal,
                error: countError
            } = await supabase
                .from("audit_logs")
                .select("id", {
                    count: "exact",
                    head: true
                });

            if (
                countError ||
                !Number.isInteger(actualTotal) ||
                actualTotal < 0
            ) {
                console.error(
                    "Audit log count failed:",
                    countError?.message || "Invalid count"
                );

                return res.status(500).json({
                    error: "serverError"
                });
            }

            if (from >= actualTotal) {
                return res.status(200).json({
                    items: [],
                    total: actualTotal,
                    page,
                    pageCount: Math.max(
                        1,
                        Math.ceil(
                            actualTotal / AUDIT_PAGE_SIZE
                        )
                    )
                });
            }
        }

        if (error) {
            console.error(
                "Audit log query failed:",
                error.message
            );

            return res.status(500).json({
                error: "serverError"
            });
        }

        const rows = entries || [];

        const actorIds = [
            ...new Set(
                rows
                    .map((entry) => entry.actor_id)
                    .filter(Boolean)
            )
        ];

        const actors = new Map();

        if (actorIds.length > 0) {
            const {
                data: profiles,
                error: actorError
            } = await supabase
                .from("profiles")
                .select("id, first_name, last_name")
                .in("id", actorIds);

            if (actorError) {
                console.error(
                    "Audit actor query failed:",
                    actorError.message
                );

                return res.status(500).json({
                    error: "serverError"
                });
            }

            for (const profile of profiles || []) {
                actors.set(profile.id, {
                    id: profile.id,
                    firstName: profile.first_name,
                    lastName: profile.last_name
                });
            }
        }

        const items = rows.map((entry) => ({
            id: entry.id,
            actorId: entry.actor_id,
            action: entry.action,
            entityType: entry.entity_type,
            entityId: entry.entity_id,
            details: entry.details,
            createdAt: entry.created_at,
            actor: actors.get(entry.actor_id) || null
        }));

        const total = count || 0;

        return res.status(200).json({
            items,
            total,
            page,
            pageCount: Math.max(
                1,
                Math.ceil(total / AUDIT_PAGE_SIZE)
            )
        });

    } catch (error) {
        console.error(
            "Audit log controller failed:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    listAuditLog
};
