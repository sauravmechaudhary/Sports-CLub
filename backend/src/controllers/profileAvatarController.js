const { randomUUID } = require("node:crypto");
const supabase = require("../config/supabase");

const {
    processProfileImage,
    ProfileImageError
} = require("../utils/profileImage");

const BUCKET = "profile-avatars";

const CONTENT_TYPES = {
    jpg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif"
};

function noStore(res) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
}

function ownedPath(id, path) {
    if (typeof path !== "string") return false;

    const parts = path.split("/");

    return (
        parts.length === 2 &&
        parts[0] === id &&
        /^[0-9a-f-]{36}[.](jpg|png|webp|gif)$/.test(parts[1])
    );
}

async function getActiveProfile(id) {
    const { data, error } = await supabase
        .from("profiles")
        .select("id, avatar_path, avatar_updated_at")
        .eq("id", id)
        .eq("status", "ACTIVE")
        .maybeSingle();

    if (error) throw error;

    return data;
}

async function removeObject(id, path) {
    if (!ownedPath(id, path)) return;

    try {
        const { error } = await supabase.storage
            .from(BUCKET)
            .remove([path]);

        if (error) throw error;
    } catch (error) {
        console.error("Avatar cleanup failed:", error.code);
    }
}

async function auditAvatar(id, action) {
    try {
        const { error } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: id,
                action,
                entity_type: "User",
                entity_id: id,
                details: {}
            });

        if (error) throw error;
    } catch (error) {
        console.error("Avatar audit failed:", error.code);
    }
}

async function updateAvatar(profile, newPath) {
    let query = supabase
        .from("profiles")
        .update({
            avatar_path: newPath,
            avatar_updated_at: new Date().toISOString()
        })
        .eq("id", profile.id)
        .eq("status", "ACTIVE");

    query = profile.avatar_path === null
        ? query.is("avatar_path", null)
        : query.eq("avatar_path", profile.avatar_path);

    query = profile.avatar_updated_at === null
        ? query.is("avatar_updated_at", null)
        : query.eq(
            "avatar_updated_at",
            profile.avatar_updated_at
        );

    const { data, error } = await query
        .select("id")
        .maybeSingle();

    if (error) throw error;

    return Boolean(data);
}

async function getAvatar(req, res) {
    noStore(res);

    try {
        const id = req.user.id;
        const profile = await getActiveProfile(id);

        if (!profile) {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (!profile.avatar_path) {
            return res.status(404).json({
                error: "avatarNotFound"
            });
        }

        if (!ownedPath(id, profile.avatar_path)) {
            throw new Error("Invalid avatar ownership");
        }

        const { data, error } = await supabase.storage
            .from(BUCKET)
            .download(profile.avatar_path);

        if (error) throw error;

        const buffer = Buffer.from(
            await data.arrayBuffer()
        );

        // Recheck account status and photograph ownership.
        const current = await getActiveProfile(id);

        if (
            !current ||
            current.avatar_path !== profile.avatar_path
        ) {
            return res.status(409).json({
                error: "avatarChanged"
            });
        }

        const extension = profile.avatar_path
            .split(".").pop();

        res.setHeader(
            "Content-Type",
            CONTENT_TYPES[extension]
        );

        res.setHeader("Content-Length", buffer.length);

        return res.status(200).end(buffer);

    } catch (error) {
        console.error("Get avatar failed:", error.code);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function uploadAvatar(req, res) {
    noStore(res);

    try {
        const id = req.user.id;

        if (!req.file?.buffer) {
            return res.status(422).json({
                error: "invalidImage"
            });
        }

        const profile = await getActiveProfile(id);

        if (!profile) {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        const image = await processProfileImage(
            req.file.buffer
        );

        const newPath =
            `${id}/${randomUUID()}.${image.extension}`;

        const { error: uploadError } =
            await supabase.storage
                .from(BUCKET)
                .upload(newPath, image.buffer, {
                    contentType: image.contentType,
                    cacheControl: "0",
                    upsert: false
                });

        if (uploadError) throw uploadError;

        // Conditional update prevents stale replacements.
        const updated = await updateAvatar(
            profile,
            newPath
        );

        if (!updated) {
            await removeObject(id, newPath);

            return res.status(409).json({
                error: "avatarChanged"
            });
        }

        await removeObject(id, profile.avatar_path);

        await auditAvatar(
            id,
            profile.avatar_path
                ? "profile.replaceAvatar"
                : "profile.uploadAvatar"
        );

        return res.status(204).end();

    } catch (error) {
        if (error instanceof ProfileImageError) {
            return res.status(
                error.code === "imageTooLarge" ? 413 : 422
            ).json({
                error: error.code
            });
        }

        console.error("Upload avatar failed:", error.code);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

async function deleteAvatar(req, res) {
    noStore(res);

    try {
        const id = req.user.id;
        const profile = await getActiveProfile(id);

        if (!profile) {
            return res.status(403).json({
                error: "forbidden"
            });
        }

        if (!profile.avatar_path) {
            return res.status(204).end();
        }

        const updated = await updateAvatar(
            profile,
            null
        );

        if (!updated) {
            return res.status(409).json({
                error: "avatarChanged"
            });
        }

        await removeObject(id, profile.avatar_path);

        await auditAvatar(
            id,
            "profile.deleteAvatar"
        );

        return res.status(204).end();

    } catch (error) {
        console.error("Delete avatar failed:", error.code);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Allow administrators to view an instructor's uploaded photograph.
async function getInstructorAvatarForAdmin(req, res) {
    noStore(res);

    try {
        const { id } = req.params;

        const { data: profile, error } = await supabase
            .from("profiles")
            .select("id, role, avatar_path")
            .eq("id", id)
            .maybeSingle();

        if (error) throw error;

        if (!profile || profile.role !== "INSTRUCTOR") {
            return res.status(404).end();
        }

        if (!profile.avatar_path) {
            return res.status(404).end();
        }

        if (!ownedPath(id, profile.avatar_path)) {
            return res.status(404).end();
        }

        const { data, error: downloadError } = await supabase.storage
            .from(BUCKET)
            .download(profile.avatar_path);

        if (downloadError) throw downloadError;

        const buffer = Buffer.from(await data.arrayBuffer());

        // Verify that the photograph has not changed during retrieval.
        const { data: current, error: checkError } = await supabase
            .from("profiles")
            .select("id, role, avatar_path")
            .eq("id", id)
            .maybeSingle();

        if (checkError) throw checkError;

        if (
            !current ||
            current.role !== "INSTRUCTOR" ||
            current.avatar_path !== profile.avatar_path
        ) {
            return res.status(404).end();
        }

        const extension = profile.avatar_path.split(".").pop();
        const contentType = CONTENT_TYPES[extension];

        if (!contentType) {
            return res.status(404).end();
        }

        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Length", buffer.length);
        res.setHeader("Content-Disposition", "inline");

        return res.status(200).end(buffer);

    } catch (error) {
        console.error("Admin instructor avatar failed:", error.code);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    getAvatar,
    uploadAvatar,
    deleteAvatar,
    getInstructorAvatarForAdmin
};