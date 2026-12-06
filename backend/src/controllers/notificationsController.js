const supabase = require("../config/supabase");

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PAGE_DEFAULT = 1;
const PAGE_MAX = 100000;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;

const NOTIFICATION_FIELDS =
    "id, type, data, created_at, read_at";

function validId(id) {
    return typeof id === "string" && UUID_PATTERN.test(id);
}

function validPositiveInteger(value, fallback, maximum) {
    if (value === undefined) return fallback;

    if (
        typeof value !== "string" ||
        !/^[0-9]+$/.test(value)
    ) {
        return null;
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        return null;
    }

    return Math.min(parsed, maximum);
}

function preventCaching(res) {
    res.setHeader("Cache-Control", "private, no-store");
}

function handleError(res, error, context) {
    console.error(
        `${context}:`,
        error?.code || "unexpectedError"
    );

    return res.status(500).json({
        error: "serverError"
    });
}

function notificationNotFound(res) {
    return res.status(404).json({
        error: "notificationNotFound"
    });
}

// GET /api/notifications
async function listNotifications(req, res) {
    preventCaching(res);

    try {
        const page = validPositiveInteger(
            req.query.page,
            PAGE_DEFAULT,
            PAGE_MAX
        );

        const limit = validPositiveInteger(
            req.query.limit,
            LIMIT_DEFAULT,
            LIMIT_MAX
        );

        if (!page || !limit) {
            return res.status(400).json({
                error: "invalidPagination"
            });
        }

        const status = req.query.status ?? "all";

        if (!["all", "unread", "read"].includes(status)) {
            return res.status(400).json({
                error: "invalidStatus"
            });
        }

        const from = (page - 1) * limit;
        const to = from + limit - 1;

        let query = supabase
            .from("notifications")
            .select(
                NOTIFICATION_FIELDS,
                { count: "exact" }
            )
            .eq("recipient_id", req.user.id);

        if (status === "unread") {
            query = query.is("read_at", null);
        } else if (status === "read") {
            query = query.not("read_at", "is", null);
        }

        const { data, error, count } = await query
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, to);

        if (error) throw error;

        return res.json({
            notifications: data || [],
            pagination: {
                page,
                limit,
                total: count || 0,
                totalPages: Math.ceil((count || 0) / limit)
            }
        });
    } catch (error) {
        return handleError(
            res,
            error,
            "List notifications failed"
        );
    }
}

// GET /api/notifications/unread-count
async function unreadCount(req, res) {
    preventCaching(res);

    try {
        const { count, error } = await supabase
            .from("notifications")
            .select("id", {
                count: "exact",
                head: true
            })
            .eq("recipient_id", req.user.id)
            .is("read_at", null);

        if (error) throw error;

        return res.json({
            unreadCount: count || 0
        });
    } catch (error) {
        return handleError(
            res,
            error,
            "Notification unread count failed"
        );
    }
}

// PATCH /api/notifications/:id/read
async function markRead(req, res) {
    preventCaching(res);

    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidNotificationId"
            });
        }

        const { data, error } = await supabase
            .from("notifications")
            .update({
                read_at: new Date().toISOString()
            })
            .eq("recipient_id", req.user.id)
            .eq("id", id)
            .is("read_at", null)
            .select("id, read_at")
            .maybeSingle();

        if (error) throw error;

        if (data) {
            return res.json({
                notification: data
            });
        }

        // Preserve the original timestamp when already read.
        const {
            data: existing,
            error: findError
        } = await supabase
            .from("notifications")
            .select("id, read_at")
            .eq("recipient_id", req.user.id)
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return notificationNotFound(res);
        }

        return res.json({
            notification: existing
        });
    } catch (error) {
        return handleError(
            res,
            error,
            "Mark notification read failed"
        );
    }
}

// PATCH /api/notifications/:id/unread
async function markUnread(req, res) {
    preventCaching(res);

    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidNotificationId"
            });
        }

        const { data, error } = await supabase
            .from("notifications")
            .update({
                read_at: null
            })
            .eq("recipient_id", req.user.id)
            .eq("id", id)
            .select("id, read_at")
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return notificationNotFound(res);
        }

        return res.json({
            notification: data
        });
    } catch (error) {
        return handleError(
            res,
            error,
            "Mark notification unread failed"
        );
    }
}

// PATCH /api/notifications/read-all
async function markAllRead(req, res) {
    preventCaching(res);

    try {
        const { count, error } = await supabase
            .from("notifications")
            .update(
                {
                    read_at: new Date().toISOString()
                },
                {
                    count: "exact"
                }
            )
            .eq("recipient_id", req.user.id)
            .is("read_at", null);

        if (error) throw error;

        return res.json({
            updatedCount: count || 0
        });
    } catch (error) {
        return handleError(
            res,
            error,
            "Mark all notifications read failed"
        );
    }
}

module.exports = {
    listNotifications,
    unreadCount,
    markRead,
    markUnread,
    markAllRead
};
