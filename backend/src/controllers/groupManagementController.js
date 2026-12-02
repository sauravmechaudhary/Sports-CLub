const supabase = require("../config/supabase");

// Validate UUID
function isUuid(value) {
    return typeof value === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

// Validate class group fields
function validateGroup(body) {
    const fieldErrors = {};

    body = body ?? {};

    const name = typeof body.name === "string"
        ? body.name.trim()
        : "";

    const location = typeof body.location === "string"
        ? body.location.trim()
        : "";

    const description = typeof body.description === "string"
        ? body.description.trim() || null
        : null;

    if (!name) {
        fieldErrors.name = ["required"];
    } else if (name.length > 120) {
        fieldErrors.name = ["tooLong"];
    }

    if (!location) {
        fieldErrors.location = ["required"];
    } else if (location.length > 200) {
        fieldErrors.location = ["tooLong"];
    }

    if (
        body.description != null &&
        typeof body.description !== "string"
    ) {
        fieldErrors.description = ["invalid"];
    } else if (description && description.length > 1000) {
        fieldErrors.description = ["tooLong"];
    }

    if (!body.disciplineId) {
        fieldErrors.disciplineId = ["required"];
    } else if (!isUuid(body.disciplineId)) {
        fieldErrors.disciplineId = ["invalid"];
    }

    if (!body.levelId) {
        fieldErrors.levelId = ["required"];
    } else if (!isUuid(body.levelId)) {
        fieldErrors.levelId = ["invalid"];
    }

    if (typeof body.isActive !== "boolean") {
        fieldErrors.isActive = ["invalid"];
    }

    return {
        fieldErrors,
        values: {
            name,
            description,
            location,
            discipline_id: body.disciplineId,
            level_id: body.levelId,
            is_active: body.isActive
        }
    };
}

// Verify discipline and level exist
async function validateReferences(values) {
    const [disciplineResult, levelResult] =
        await Promise.all([
            supabase
                .from("disciplines")
                .select("id")
                .eq("id", values.discipline_id)
                .maybeSingle(),

            supabase
                .from("levels")
                .select("id")
                .eq("id", values.level_id)
                .maybeSingle()
        ]);

    if (disciplineResult.error) {
        throw disciplineResult.error;
    }

    if (levelResult.error) {
        throw levelResult.error;
    }

    const fieldErrors = {};

    if (!disciplineResult.data) {
        fieldErrors.disciplineId = ["invalid"];
    }

    if (!levelResult.data) {
        fieldErrors.levelId = ["invalid"];
    }

    return fieldErrors;
}

// Write administrative audit log
async function writeAudit(req, action, groupId, details) {
    const { error } = await supabase
        .from("audit_logs")
        .insert({
            actor_id: req.user.id,
            action,
            entity_type: "ClassGroup",
            entity_id: groupId,
            details
        });

    if (error) throw error;
}

// POST /api/admin/groups
async function createGroup(req, res) {
    try {
        const { fieldErrors, values } =
            validateGroup(req.body);

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        const referenceErrors =
            await validateReferences(values);

        if (Object.keys(referenceErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: referenceErrors
            });
        }

        // Create class group
        const { data, error } = await supabase
            .from("class_groups")
            .insert(values)
            .select("id, name")
            .single();

        if (error) {
            if (error.code === "23503") {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors:
                        await validateReferences(values)
                });
            }

            throw error;
        }

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.create",
            data.id,
            {
                name: data.name,
                disciplineId: values.discipline_id,
                levelId: values.level_id
            }
        );

        return res.status(201).json({
            id: data.id
        });

    } catch (error) {
        console.error(
            "Create class group error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// PATCH /api/admin/groups/:id
async function updateGroup(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Verify that the group exists
        const { data: existingGroup, error: groupError } =
            await supabase
                .from("class_groups")
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!existingGroup) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Validate submitted fields
        const { fieldErrors, values } =
            validateGroup(req.body);

        if (Object.keys(fieldErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors
            });
        }

        // Verify discipline and level
        const referenceErrors =
            await validateReferences(values);

        if (Object.keys(referenceErrors).length > 0) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: referenceErrors
            });
        }

        // Update class group
        const { data, error } = await supabase
            .from("class_groups")
            .update(values)
            .eq("id", id)
            .select("id, name")
            .maybeSingle();

        if (error) {
            if (error.code === "23503") {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors:
                        await validateReferences(values)
                });
            }

            throw error;
        }

        if (!data) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.update",
            id,
            {
                previousName: existingGroup.name,
                name: values.name,
                disciplineId: values.discipline_id,
                levelId: values.level_id,
                isActive: values.is_active
            }
        );

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Update class group error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// DELETE /api/admin/groups/:id
async function deleteGroup(req, res) {
    try {
        const { id } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Find group before deletion
        const { data: group, error: findError } =
            await supabase
                .from("class_groups")
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (findError) throw findError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Delete group and cascade dependent records
        const { data, error } = await supabase
            .from("class_groups")
            .delete()
            .eq("id", id)
            .select("id")
            .maybeSingle();

        if (error) throw error;

        if (!data) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.delete",
            id,
            { name: group.name }
        );

        return res.status(204).send();

    } catch (error) {
        console.error("Delete class group error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}
// POST /api/admin/groups/:id/instructors
async function addInstructor(req, res) {
    try {
        const { id } = req.params;
        const { instructorId } = req.body ?? {};

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        if (!isUuid(instructorId)) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    instructorId: ["required"]
                }
            });
        }

        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        const { data: instructor, error: instructorError } =
            await supabase
                .from("profiles")
                .select("id, role, status")
                .eq("id", instructorId)
                .maybeSingle();

        if (instructorError) throw instructorError;
        console.log("Instructor assignment diagnostic:", {
    instructorId,
    instructor,
    instructorError
});

        if (
            !instructor ||
            instructor.role !== "INSTRUCTOR" ||
            instructor.status !== "ACTIVE"
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    instructorId: ["notAnInstructor"]
                }
            });
        }

        const { data: existing, error: existingError } =
            await supabase
                .from("group_instructors")
                .select("id")
                .eq("class_group_id", id)
                .eq("instructor_id", instructorId)
                .maybeSingle();

        if (existingError) throw existingError;

        if (existing) {
            return res.status(409).json({
                error: "instructorAlreadyAssigned"
            });
        }

        const { error } = await supabase
            .from("group_instructors")
            .insert({
                class_group_id: id,
                instructor_id: instructorId
            });

        if (error) {
            if (error.code === "23505") {
                return res.status(409).json({
                    error: "instructorAlreadyAssigned"
                });
            }

            throw error;
        }

        await writeAudit(
            req,
            "classGroup.instructor.add",
            id,
            { instructorId }
        );

        return res.status(204).send();

    } catch (error) {
        console.error("Add instructor error:", error.message);

        return res.status(500).json({
            error: "serverError"
        });
    }
}
// DELETE /api/admin/groups/:id/instructors/:instructorId
async function removeInstructor(req, res) {
    try {
        const { id, instructorId } = req.params;

        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        if (!isUuid(instructorId)) {
            return res.status(404).json({
                error: "instructorNotFound"
            });
        }

        // Verify that the group exists
        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Verify instructor assignment
        const { data: assignment, error: assignmentError } =
            await supabase
                .from("group_instructors")
                .select("id")
                .eq("class_group_id", id)
                .eq("instructor_id", instructorId)
                .maybeSingle();

        if (assignmentError) throw assignmentError;

        if (!assignment) {
            return res.status(404).json({
                error: "instructorNotAssigned"
            });
        }

        // Clear this instructor as default for the group's schedule
        const { error: scheduleError } = await supabase
            .from("weekly_schedule_rules")
            .update({ instructor_id: null })
            .eq("class_group_id", id)
            .eq("instructor_id", instructorId);

        if (scheduleError) throw scheduleError;

        // Remove instructor assignment
        const { error: deleteError } = await supabase
            .from("group_instructors")
            .delete()
            .eq("class_group_id", id)
            .eq("instructor_id", instructorId);

        if (deleteError) throw deleteError;

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.instructor.remove",
            id,
            { instructorId }
        );

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Remove instructor error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

// POST /api/admin/groups/:id/schedule
async function addSchedule(req, res) {
    try {
        const { id } = req.params;
        const {
            weekdays,
            startTime,
            endTime,
            validFrom,
            validUntil,
            instructorId
        } = req.body ?? {};

        // Validate group UUID
        if (!isUuid(id)) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Validate group exists
        const { data: group, error: groupError } =
            await supabase
                .from("class_groups")
                .select("id, name")
                .eq("id", id)
                .maybeSingle();

        if (groupError) throw groupError;

        if (!group) {
            return res.status(404).json({
                error: "groupNotFound"
            });
        }

        // Validate weekdays
        if (
            !Array.isArray(weekdays) ||
            weekdays.length === 0 ||
            weekdays.some(
                day => !Number.isInteger(day) ||
                    day < 1 || day > 7
            )
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    weekdays: ["invalid"]
                }
            });
        }

        // Remove duplicate weekdays
        const uniqueWeekdays = [...new Set(weekdays)];

        // Validate times
        const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (
            typeof startTime !== "string" ||
            typeof endTime !== "string" ||
            !timePattern.test(startTime) ||
            !timePattern.test(endTime) ||
            endTime <= startTime
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    endTime: ["invalid"]
                }
            });
        }

        // Validate dates
        function validDate(value) {
            if (
                typeof value !== "string" ||
                !/^\d{4}-\d{2}-\d{2}$/.test(value)
            ) {
                return false;
            }

            const date = new Date(`${value}T00:00:00.000Z`);

            return !Number.isNaN(date.getTime()) &&
                date.toISOString().slice(0, 10) === value;
        }

        if (!validDate(validFrom)) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    validFrom: ["invalid"]
                }
            });
        }

        const until = validUntil || null;

        if (
            until !== null &&
            (!validDate(until) || until < validFrom)
        ) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: {
                    validUntil: ["dateRange"]
                }
            });
        }

        // Default instructor is optional
        const selectedInstructorId =
            instructorId === undefined || instructorId === ""
                ? null
                : instructorId;

        if (selectedInstructorId !== null) {
            if (!isUuid(selectedInstructorId)) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        instructorId: ["invalid"]
                    }
                });
            }

            const { data: instructor, error: instructorError } =
                await supabase
                    .from("profiles")
                    .select("id, role, status")
                    .eq("id", selectedInstructorId)
                    .maybeSingle();

            if (instructorError) throw instructorError;

            if (
                !instructor ||
                instructor.role !== "INSTRUCTOR" ||
                instructor.status !== "ACTIVE"
            ) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        instructorId: ["notAnInstructor"]
                    }
                });
            }

            const { data: assignment, error: assignmentError } =
                await supabase
                    .from("group_instructors")
                    .select("id")
                    .eq("class_group_id", id)
                    .eq("instructor_id", selectedInstructorId)
                    .maybeSingle();

            if (assignmentError) throw assignmentError;

            if (!assignment) {
                return res.status(422).json({
                    error: "validation",
                    fieldErrors: {
                        instructorId: ["notGroupInstructor"]
                    }
                });
            }
        }

        // Create one schedule rule for each selected weekday
        const rules = uniqueWeekdays.map(weekday => ({
            class_group_id: id,
            weekday,
            start_time: startTime,
            end_time: endTime,
            valid_from: validFrom,
            valid_until: until,
            instructor_id: selectedInstructorId
        }));

        const { data: createdRules, error: insertError } =
            await supabase
                .from("weekly_schedule_rules")
                .insert(rules)
                .select();

        if (insertError) {
            if (insertError.code === "23505") {
                return res.status(409).json({
                    error: "scheduleAlreadyExists"
                });
            }

            throw insertError;
        }

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.schedule.add",
            id,
            {
                weekdays: uniqueWeekdays,
                startTime,
                endTime,
                validFrom,
                validUntil: until,
                instructorId: selectedInstructorId,
                created: createdRules.length
            }
        );

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Add weekly schedule error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}



async function removeSchedule(req, res) {
    try {
        const { id, ruleId } = req.params;

        if (!isUuid(id) || !isUuid(ruleId)) {
            return res.status(400).json({
                error: "validation"
            });
        }

        // Delete only the selected rule belonging to this group
        const { data: removedRule, error: deleteError } =
            await supabase
                .from("weekly_schedule_rules")
                .delete()
                .eq("id", ruleId)
                .eq("class_group_id", id)
                .select()
                .maybeSingle();

        if (deleteError) throw deleteError;

        if (!removedRule) {
            return res.status(404).json({
                error: "notFound"
            });
        }

        // Record administrative action
        await writeAudit(
            req,
            "classGroup.schedule.remove",
            id,
            {
                ruleId: removedRule.id,
                weekday: removedRule.weekday,
                startTime: removedRule.start_time,
                endTime: removedRule.end_time,
                validFrom: removedRule.valid_from,
                validUntil: removedRule.valid_until,
                instructorId: removedRule.instructor_id
            }
        );

        return res.status(204).send();

    } catch (error) {
        console.error(
            "Remove weekly schedule error:",
            error.message
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    createGroup,
    updateGroup,
    deleteGroup,
    addInstructor,
    removeInstructor,
    addSchedule,
    removeSchedule
};