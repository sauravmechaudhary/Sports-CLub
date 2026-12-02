const supabase = require("../config/supabase");

// GET /api/disciplines
async function listDisciplines(req, res) {
    try {
        const { data, error } = await supabase
            .from("disciplines")
            .select(`
                id,
                name,
                description,
                class_groups(count)
            `)
            .order("name", { ascending: true });

        if (error) throw error;

        const disciplines = data.map((discipline) => ({
            id: discipline.id,
            name: discipline.name,
            description: discipline.description,
            classGroupCount:
                discipline.class_groups?.[0]?.count ?? 0
        }));

        disciplines.sort((a, b) =>
            a.name.localeCompare(b.name, "fi")
        );

        return res.json(disciplines);

    } catch (error) {
        console.error("List disciplines error:", error.message);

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
            .select(`
                id,
                name,
                sort_order,
                class_groups(count)
            `)
            .order("sort_order", { ascending: true })
            .order("name", { ascending: true });

        if (error) throw error;

        const levels = data.map((level) => ({
            id: level.id,
            name: level.name,
            sortOrder: level.sort_order,
            classGroupCount:
                level.class_groups?.[0]?.count ?? 0
        }));

        return res.json(levels);

    } catch (error) {
        console.error("List levels error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    listDisciplines,
    listLevels
};
