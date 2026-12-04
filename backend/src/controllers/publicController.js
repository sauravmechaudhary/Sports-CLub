
const supabase = require("../config/supabase");

const BUCKET = "profile-avatars";

const IMAGE_TYPES = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif"
};

function publicInstructorQuery() {
    return supabase
        .from("profiles")
        .select(`
            id,
            first_name,
            last_name,
            bio_en,
            bio_fi,
            avatar_path
        `)
        .eq("role", "INSTRUCTOR")
        .eq("status", "ACTIVE")
        .eq("is_public_instructor", true)
        .eq("public_profile_consent", true);
}

// Public next training.
async function getNextTraining(req, res) {
    res.setHeader("Cache-Control", "no-store");

    try {
        const now = new Date().toISOString();

        const { data, error } = await supabase
            .from("class_sessions")
            .select(`
                starts_at,
                ends_at,
                class_groups!inner(
                    name,
                    location,
                    disciplines(name),
                    levels(name)
                )
            `)
            .eq("status", "SCHEDULED")
            .eq("is_public", true)
            .eq("class_groups.is_active", true)
            .eq("class_groups.is_public", true)
            .gte("starts_at", now)
            .order("starts_at", { ascending: true })
            .order("id", { ascending: true })
            .limit(1)
            .maybeSingle();

        if (error) {
            console.error("Public next training query failed:", error.code);

            return res.status(503).json({
                error: "trainingUnavailable"
            });
        }

        if (!data) {
            return res.json({ training: null });
        }

        const group = data.class_groups;

        return res.json({
            training: {
                groupName: group.name,
                discipline: group.disciplines?.name ?? null,
                level: group.levels?.name ?? null,
                location: group.location,
                startsAt: data.starts_at,
                endsAt: data.ends_at
            }
        });
    } catch (error) {
        console.error("Public next training request failed");

        return res.status(503).json({
            error: "trainingUnavailable"
        });
    }
}

// Return instructors who have been approved and consented to publication.
async function getPublicInstructors(req, res) {
    res.setHeader("Cache-Control", "no-store");

    try {
        const { data, error } = await publicInstructorQuery()
            .order("first_name", { ascending: true })
            .order("last_name", { ascending: true });

        if (error) throw error;

        const instructors = (data || []).map(person => ({
            id: person.id,
            firstName: person.first_name,
            lastName: person.last_name,
            bioEn: person.bio_en || "",
            bioFi: person.bio_fi || "",
            avatarUrl: person.avatar_path
                ? `/api/public/instructors/${person.id}/avatar`
                : null
        }));

        return res.json({ instructors });

    } catch (error) {
        console.error("Public instructors query failed:", error.code);

        return res.status(503).json({
            error: "instructorsUnavailable"
        });
    }
}

// Only serve photographs while the instructor is publicly approved
// and has explicitly consented to publication.
async function getPublicInstructorAvatar(req, res) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    try {
        const { id } = req.params;

        const { data: person, error } = await publicInstructorQuery()
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!person || !person.avatar_path) {
            return res.status(404).end();
        }

        const path = person.avatar_path;
        const parts = path.split("/");

        if (
            parts.length !== 2 ||
            parts[0] !== id ||
            !/^[0-9a-f-]{36}\.(jpg|jpeg|png|webp|gif)$/i.test(parts[1])
        ) {
            return res.status(404).end();
        }

        const extension = parts[1].split(".").pop().toLowerCase();
        const contentType = IMAGE_TYPES[extension];

        if (!contentType) {
            return res.status(404).end();
        }

        const { data, error: downloadError } = await supabase.storage
            .from(BUCKET)
            .download(path);

        if (downloadError) throw downloadError;

        const buffer = Buffer.from(await data.arrayBuffer());

        // Recheck consent, approval, active status and photograph ownership.
        const { data: current, error: checkError } =
            await publicInstructorQuery()
                .select("id, avatar_path")
                .eq("id", id)
                .maybeSingle();

        if (checkError) throw checkError;

        if (!current || current.avatar_path !== path) {
            return res.status(404).end();
        }

        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Length", buffer.length);
        res.setHeader("Content-Disposition", "inline");

        return res.status(200).end(buffer);

    } catch (error) {
        console.error("Public instructor photograph failed:", error.code);

        return res.status(503).json({
            error: "avatarUnavailable"
        });
    }
}

module.exports = {
    getNextTraining,
    getPublicInstructors,
    getPublicInstructorAvatar
};
