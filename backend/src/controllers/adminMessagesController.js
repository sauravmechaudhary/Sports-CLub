const supabase = require("../config/supabase");

const UUID_PATTERN =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PAGE_DEFAULT = 1;
const LIMIT_DEFAULT = 20;
const LIMIT_MAX = 100;

function validId(id) {
    return typeof id === "string" && UUID_PATTERN.test(id);
}

function validPositiveInteger(value, fallback, maximum) {
    if (value === undefined) return fallback;

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed) || parsed < 1) {
        return null;
    }

    return maximum ? Math.min(parsed, maximum) : parsed;
}

function handleError(res, error, context) {
    console.error(`${context}:`, error.message);

    return res.status(500).json({
        error: "serverError"
    });
}

// GET /api/admin/messages
async function listMessages(req, res) {
    try {
        const page = validPositiveInteger(
            req.query.page,
            PAGE_DEFAULT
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

        const status = req.query.status || "all";

        if (!["all", "unread", "read", "resolved"].includes(status)) {
            return res.status(400).json({
                error: "invalidStatus"
            });
        }

        const topic = req.query.topic;

        if (
            topic !== undefined &&
            !["general", "membership", "training"].includes(topic)
        ) {
            return res.status(400).json({
                error: "invalidTopic"
            });
        }

        const from = (page - 1) * limit;
        const to = from + limit - 1;

        let query = supabase
            .from("contact_messages")
            .select(
                "id, name, email, topic, message, created_at, read_at, resolved_at",
                { count: "exact" }
            );

        if (status === "unread") {
            query = query.is("read_at", null);
        } else if (status === "read") {
            query = query.not("read_at", "is", null)
                .is("resolved_at", null);
        } else if (status === "resolved") {
            query = query.not("resolved_at", "is", null);
        }

        if (topic) {
            query = query.eq("topic", topic);
        }

        const { data, error, count } = await query
            .order("created_at", { ascending: false })
            .range(from, to);

        if (error) throw error;

        return res.json({
            messages: data,
            pagination: {
                page,
                limit,
                total: count || 0,
                totalPages: Math.ceil((count || 0) / limit)
            }
        });
    } catch (error) {
        return handleError(res, error, "List contact messages failed");
    }
}

// GET /api/admin/messages/unread-count
async function unreadCount(req, res) {
    try {
        const { count, error } = await supabase
            .from("contact_messages")
            .select("id", {
                count: "exact",
                head: true
            })
            .is("read_at", null);

        if (error) throw error;

        return res.json({
            unreadCount: count || 0
        });
    } catch (error) {
        return handleError(res, error, "Unread count failed");
    }
}

// GET /api/admin/messages/:id
async function getMessage(req, res) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidMessageId"
            });
        }

        const { data, error } = await supabase
            .from("contact_messages")
            .select("*")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: "messageNotFound"
            });
        }

        return res.json({ message: data });
    } catch (error) {
        return handleError(res, error, "Get contact message failed");
    }
}

// PATCH /api/admin/messages/:id/read
async function markRead(req, res) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidMessageId"
            });
        }

        const { data: existing, error: findError } = await supabase
            .from("contact_messages")
            .select("id, read_at")
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return res.status(404).json({
                error: "messageNotFound"
            });
        }

        if (existing.read_at) {
            return res.json({
                message: { id, read_at: existing.read_at }
            });
        }

        const { data, error } = await supabase
            .from("contact_messages")
            .update({
                read_at: new Date().toISOString()
            })
            .eq("id", id)
            .select("id, read_at")
            .single();

        if (error) throw error;

        return res.json({ message: data });
    } catch (error) {
        return handleError(res, error, "Mark contact message read failed");
    }
}

// PATCH /api/admin/messages/:id/resolve
async function resolveMessage(req, res) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidMessageId"
            });
        }

        const { data: existing, error: findError } = await supabase
            .from("contact_messages")
            .select("id, read_at, resolved_at")
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return res.status(404).json({
                error: "messageNotFound"
            });
        }

        if (existing.resolved_at) {
            return res.json({ message: existing });
        }

        const now = new Date().toISOString();

        const { data, error } = await supabase
            .from("contact_messages")
            .update({
                read_at: existing.read_at || now,
                resolved_at: now
            })
            .eq("id", id)
            .select("id, read_at, resolved_at")
            .single();

        if (error) throw error;

        return res.json({ message: data });
    } catch (error) {
        return handleError(res, error, "Resolve contact message failed");
    }
}

// PATCH /api/admin/messages/:id/reopen
async function reopenMessage(req, res) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                error: "invalidMessageId"
            });
        }

        const { data: existing, error: findError } = await supabase
            .from("contact_messages")
            .select("id, read_at, resolved_at")
            .eq("id", id)
            .maybeSingle();

        if (findError) throw findError;

        if (!existing) {
            return res.status(404).json({
                error: "messageNotFound"
            });
        }

        if (!existing.resolved_at) {
            return res.json({ message: existing });
        }

        const { data, error } = await supabase
            .from("contact_messages")
            .update({
                resolved_at: null
            })
            .eq("id", id)
            .select("id, read_at, resolved_at")
            .single();

        if (error) throw error;

        return res.json({ message: data });
    } catch (error) {
        return handleError(res, error, "Reopen contact message failed");
    }
}

module.exports = {
    listMessages,
    unreadCount,
    getMessage,
    markRead,
    resolveMessage,
    reopenMessage
};
