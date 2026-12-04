const supabase = require("../config/supabase");
const { sendContactEmail } = require("../utils/mailer");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOPICS = ["general", "membership", "training"];

// Very small spam guard: at most 5 messages per address in 10 minutes.
// (Kept in memory, so it resets when the server restarts.)
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const recent = new Map();

function tooManyRequests(key) {
    const now = Date.now();
    const times = (recent.get(key) || []).filter(time => now - time < WINDOW_MS);

    if (times.length >= MAX_PER_WINDOW) {
        recent.set(key, times);
        return true;
    }

    times.push(now);
    recent.set(key, times);
    return false;
}

function clean(value) {
    return typeof value === "string" ? value.trim() : "";
}

// POST /api/messages  (public) - the Contact page form
async function createMessage(req, res) {
    try {
        if (tooManyRequests(req.ip)) {
            return res.status(429).json({ error: "tooManyRequests" });
        }

        const body = req.body || {};
        const name = clean(body.name);
        const email = clean(body.email).toLowerCase();
        const topic = clean(body.topic) || "general";
        const text = clean(body.text);

        const fieldErrors = {};
        const add = (field, code) => {
            fieldErrors[field] = [...(fieldErrors[field] || []), code];
        };

        if (!name) add("name", "required");
        else if (name.length > 100) add("name", "tooLong");

        if (!email) add("email", "required");
        else if (email.length > 254 || !EMAIL_PATTERN.test(email)) add("email", "email");

        if (!TOPICS.includes(topic)) add("topic", "invalid");

        if (!text) add("text", "required");
        else if (text.length > 2000) add("text", "tooLong");

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({ error: "validation", fieldErrors });
        }

        const { data, error } = await supabase
            .from("contact_messages")
            .insert({ name, email, topic, message: text })
            .select("id")
            .single();

        if (error) throw error;

        // Tell the administrator by email. The message is already saved, so a failed
        // email is only logged and the visitor still sees "message sent".
        sendContactEmail({ name, email, topic, text }).catch(mailError => {
            console.error("Contact email failed:", mailError.message);
        });

        return res.status(201).json({ id: data.id });
    } catch (error) {
        console.error("Create message error:", error.message);
        return res.status(500).json({ error: "serverError" });
    }
}

module.exports = { createMessage };