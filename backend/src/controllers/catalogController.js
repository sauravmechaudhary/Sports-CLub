const supabase = require("../config/supabase");

// Catalog configuration.
const DISCIPLINES = {
    table: "disciplines",
    entity: "Discipline",
    action: "discipline",
    foreignKey: "discipline_id",
    notFound: "disciplineNotFound",
    inUse: "disciplineInUse",
    select: "id, name, description, class_groups(count)"
};

const LEVELS = {
    table: "levels",
    entity: "Level",
    action: "level",
    foreignKey: "level_id",
    notFound: "levelNotFound",
    inUse: "levelInUse",
    select: "id, name, sort_order, class_groups(count)"
};

// Validate UUIDs.
function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Convert database records into Dashboard format.
function formatRecord(record, config) {
    const result = {
        id: record.id,
        name: record.name,
        classGroupCount:
            record.class_groups?.[0]?.count ?? 0
    };

    if (config.table === "disciplines") {
        result.description = record.description;
    } else {
        result.sortOrder = record.sort_order;
    }

    return result;
}

// Validate submitted form values.
function validateValues(body, config) {
    const errors = {};
    const values = {};

    const name =
        typeof body.name === "string"
            ? body.name.trim()
            : "";

    if (!name) {
        errors.name = ["required"];
    } else if (name.length > 100) {
        errors.name = ["tooLong"];
    }

    values.name = name;

    if (config.table === "disciplines") {
        const description =
            typeof body.description === "string"
                ? body.description.trim()
                : "";

        if (
            body.description != null &&
            typeof body.description !== "string"
        ) {
            errors.description = ["invalid"];
        } else if (description.length > 1000) {
            errors.description = ["tooLong"];
        }

        values.description = description || null;

    } else {
        const sortOrder = body.sortOrder;

        if (
            !Number.isInteger(sortOrder) ||
            sortOrder < 0 ||
            sortOrder > 1000
        ) {
            errors.sortOrder = ["invalid"];
        }

        values.sort_order = sortOrder;
    }

    return { errors, values };
}

// Record administrative actions.
async function writeAudit(req, config, action, id, details) {
    const { error } = await supabase
        .from("audit_logs")
        .insert({
            actor_id: req.user.id,
            action: `${config.action}.${action}`,
            entity_type: config.entity,
            entity_id: id,
            details
        });

    if (error) throw error;
}

// Count class groups using a catalog record.
async function countGroups(config, id) {
    const { count, error } = await supabase
        .from("class_groups")
        .select("id", {
            count: "exact",
            head: true
        })
        .eq(config.foreignKey, id);

    if (error) throw error;

    return count ?? 0;
}

// Return duplicate-name validation error.
function duplicateName(res) {
    return res.status(422).json({
        error: "validation",
        fieldErrors: {
            name: ["nameTaken"]
        }
    });
}

// GET /api/disciplines
async function listDisciplines(req, res) {
    try {
        const { data, error } = await supabase
            .from("disciplines")
            .select(DISCIPLINES.select)
            .order("name", { ascending: true });

        if (error) throw error;

        const disciplines = data.map(record =>
            formatRecord(record, DISCIPLINES)
        );

        disciplines.sort((a, b) =>
            a.name.localeCompare(b.name, "fi")
        );

        return res.json(disciplines);

    } catch (error) {
        console.error(
            "List disciplines error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// GET /api/levels
async function listLevels(req, res) {
    try {
        const { data, error } = await supabase
            .from("levels")
            .select(LEVELS.select)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) throw error;

        const levels = data.map(record =>
            formatRecord(record, LEVELS)
        );

        return res.json(levels);

    } catch (error) {
        console.error(
            "List levels error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Shared create function.
async function createRecord(req, res, config) {
    try {
        const { errors, values } = validateValues(
            req.body || {},
            config
        );

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        const { data, error } = await supabase
            .from(config.table)
            .insert(values)
            .select(config.select)
            .single();

        if (error?.code === "23505") {
            return duplicateName(res);
        }

        if (error) throw error;

        await writeAudit(
            req,
            config,
            "create",
            data.id,
            { name: data.name }
        );

        return res.status(201).json(
            formatRecord(data, config)
        );

    } catch (error) {
        console.error(
            `Create ${config.action} error:`,
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Shared update function.
async function updateRecord(req, res, config) {
    try {
        const id = req.params.id;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: config.notFound
            });
        }

        const { errors, values } = validateValues(
            req.body || {},
            config
        );

        if (Object.keys(errors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: errors
            });
        }

        const { data, error } = await supabase
            .from(config.table)
            .update(values)
            .eq("id", id)
            .select(config.select)
            .maybeSingle();

        if (error?.code === "23505") {
            return duplicateName(res);
        }

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: config.notFound
            });
        }

        await writeAudit(
            req,
            config,
            "update",
            id,
            { name: data.name }
        );

        return res.json(
            formatRecord(data, config)
        );

    } catch (error) {
        console.error(
            `Update ${config.action} error:`,
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Shared delete function.
async function deleteRecord(req, res, config) {
    try {
        const id = req.params.id;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: config.notFound
            });
        }

        // Check whether the record exists.
        const { data: record, error: lookupError } =
            await supabase
                .from(config.table)
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (lookupError) throw lookupError;

        if (!record) {
            return res.status(404).json({
                error: config.notFound
            });
        }

        // Prevent deletion of records used by groups.
        const count = await countGroups(config, id);

        if (count > 0) {
            return res.status(409).json({
                error: config.inUse,
                params: { count }
            });
        }

        const { data: deleted, error: deleteError } =
            await supabase
                .from(config.table)
                .delete()
                .eq("id", id)
                .select("id")
                .maybeSingle();

        // Handle foreign-key conflicts.
        if (deleteError?.code === "23503") {
            const currentCount =
                await countGroups(config, id);

            return res.status(409).json({
                error: config.inUse,
                params: { count: currentCount }
            });
        }

        if (deleteError) throw deleteError;

        if (!deleted) {
            return res.status(404).json({
                error: config.notFound
            });
        }

        await writeAudit(
            req,
            config,
            "delete",
            id,
            { name: record.name }
        );

        return res.status(204).send();

    } catch (error) {
        console.error(
            `Delete ${config.action} error:`,
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// Discipline write endpoints.
async function createDiscipline(req, res) {
    return createRecord(req, res, DISCIPLINES);
}

async function updateDiscipline(req, res) {
    return updateRecord(req, res, DISCIPLINES);
}

async function deleteDiscipline(req, res) {
    return deleteRecord(req, res, DISCIPLINES);
}

// Level write endpoints.
async function createLevel(req, res) {
    return createRecord(req, res, LEVELS);
}

async function updateLevel(req, res) {
    return updateRecord(req, res, LEVELS);
}

async function deleteLevel(req, res) {
    return deleteRecord(req, res, LEVELS);
}

module.exports = {
    listDisciplines,
    listLevels,
    createDiscipline,
    updateDiscipline,
    deleteDiscipline,
    createLevel,
    updateLevel,
    deleteLevel
};