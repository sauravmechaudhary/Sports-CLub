const supabase = require("../config/supabase");

const {
    validateExportQuery
} = require("../utils/exportQuery");

const {
    CONTENT_TYPES,
    toCsv,
    toXml,
    toJson
} = require("../utils/exportFormats");

const { DateTime } = require("luxon");
const { CLUB_TIME_ZONE } = require("../utils/exportQuery");

const {
    fetchAllRows,
    indexById,
    groupBy,
    comparePeople,
    compareText,
    fullName,
    formatTime,
    formatTimestamp
} = require("../utils/exportData");

const PERSON_COLUMNS = Object.freeze([
    "id",
    "firstName",
    "lastName",
    "email",
    "phone",
    "status",
    "dateOfBirth",
    "emergencyContact",
    "createdAt",
    "approvedAt"
]);

const PERSON_SELECT = [
    "id",
    "first_name",
    "last_name",
    "email",
    "phone",
    "status",
    "date_of_birth",
    "emergency_contact",
    "created_at",
    "approved_at"
].join(",");

const PEOPLE_DATASETS = Object.freeze({
    members: "MEMBER",
    instructors: "INSTRUCTOR",
    admins: "ADMIN"
});

function personRow(person) {
    return {
        id: person.id,
        firstName: person.first_name,
        lastName: person.last_name,
        email: person.email,
        phone: person.phone ?? null,
        status: person.status,
        dateOfBirth: person.date_of_birth ?? null,
        emergencyContact: person.emergency_contact ?? null,
        createdAt: formatTimestamp(person.created_at),
        approvedAt: formatTimestamp(person.approved_at)
    };
}

function groupNames(relationships, groupsById) {
    return relationships
        .map((row) =>
            groupsById.get(row.class_group_id)?.name
        )
        .filter(Boolean)
        .join("; ");
}

async function buildPeopleExport(dataset) {
    if (!Object.hasOwn(PEOPLE_DATASETS, dataset)) {
        throw new Error("Unsupported people export dataset");
    }

    const role = PEOPLE_DATASETS[dataset];

    const people = await fetchAllRows(
        "profiles",
        PERSON_SELECT,
        (query) => query.eq("role", role)
    );

    const columns = [...PERSON_COLUMNS];

    const itemName = dataset.slice(0, -1);

    people.sort(comparePeople);

    if (dataset === "admins") {
        return {
            itemName,
            columns,
            rows: people.map(personRow)
        };
    }

    columns.push("enrolledGroups");

    if (dataset === "instructors") {
        columns.push("teachesGroups");
    }

    if (people.length === 0) {
        return {
            itemName,
            columns,
            rows: []
        };
    }

    const [
        groups,
        enrollments,
        assignments
    ] = await Promise.all([
        fetchAllRows(
            "class_groups",
            "id,name"
        ),
        fetchAllRows(
            "enrollments",
            "id,member_id,class_group_id"
        ),
        dataset === "instructors"
            ? fetchAllRows(
                "group_instructors",
                "id,instructor_id,class_group_id"
            )
            : Promise.resolve([])
    ]);

    const groupsById = indexById(groups);

    const enrollmentsByPerson = groupBy(
        enrollments,
        "member_id"
    );

    const assignmentsByPerson = groupBy(
        assignments,
        "instructor_id"
    );

    const rows = people.map((person) => {
        const row = personRow(person);

        row.enrolledGroups = groupNames(
            enrollmentsByPerson.get(person.id) || [],
            groupsById
        );

        if (dataset === "instructors") {
            row.teachesGroups = groupNames(
                assignmentsByPerson.get(person.id) || [],
                groupsById
            );
        }

        return row;
    });

    return {
        itemName,
        columns,
        rows
    };
}

const WEEKDAYS_SHORT = [
    "", "Mon", "Tue", "Wed",
    "Thu", "Fri", "Sat", "Sun"
];

const CLASS_GROUP_COLUMNS = Object.freeze([
    "id",
    "name",
    "discipline",
    "level",
    "location",
    "isActive",
    "instructors",
    "weeklySchedule",
    "enrolledCount",
    "description"
]);

const ENROLLMENT_COLUMNS = Object.freeze([
    "id",
    "memberId",
    "memberFirstName",
    "memberLastName",
    "memberEmail",
    "classGroupId",
    "classGroupName",
    "discipline",
    "level",
    "enrolledAt"
]);

async function buildClassGroupsExport() {
    const [
        groups,
        disciplines,
        levels,
        assignments,
        people,
        rules,
        enrollments
    ] = await Promise.all([
        fetchAllRows(
            "class_groups",
            "id,name,discipline_id,level_id,location,is_active,description"
        ),
        fetchAllRows(
            "disciplines",
            "id,name"
        ),
        fetchAllRows(
            "levels",
            "id,name"
        ),
        fetchAllRows(
            "group_instructors",
            "id,class_group_id,instructor_id"
        ),
        fetchAllRows(
            "profiles",
            "id,first_name,last_name"
        ),
        fetchAllRows(
            "weekly_schedule_rules",
            "id,class_group_id,weekday,start_time,end_time"
        ),
        fetchAllRows(
            "enrollments",
            "id,class_group_id"
        )
    ]);

    const disciplinesById = indexById(disciplines);
    const levelsById = indexById(levels);
    const peopleById = indexById(people);

    const assignmentsByGroup = groupBy(
        assignments,
        "class_group_id"
    );

    const rulesByGroup = groupBy(
        rules,
        "class_group_id"
    );

    const enrollmentsByGroup = groupBy(
        enrollments,
        "class_group_id"
    );

    groups.sort((a, b) =>
        compareText(a.name, b.name)
    );

    const rows = groups.map((group) => {
        const instructors = (
            assignmentsByGroup.get(group.id) || []
        )
            .map((assignment) =>
                peopleById.get(assignment.instructor_id)
            )
            .filter(Boolean)
            .sort(comparePeople)
            .map(fullName)
            .join("; ");

        const weeklySchedule = (
            rulesByGroup.get(group.id) || []
        )
            .sort((a, b) =>
                a.weekday - b.weekday ||
                a.start_time.localeCompare(b.start_time)
            )
            .map((rule) =>
                `${WEEKDAYS_SHORT[rule.weekday]} ` +
                `${formatTime(rule.start_time)}` +
                `–${formatTime(rule.end_time)}`
            )
            .join("; ");

        return {
            id: group.id,
            name: group.name,
            discipline:
                disciplinesById.get(group.discipline_id)?.name ?? null,
            level:
                levelsById.get(group.level_id)?.name ?? null,
            location: group.location ?? null,
            isActive: group.is_active,
            instructors,
            weeklySchedule,
            enrolledCount: (
                enrollmentsByGroup.get(group.id) || []
            ).length,
            description: group.description ?? null
        };
    });

    return {
        itemName: "classGroup",
        columns: [...CLASS_GROUP_COLUMNS],
        rows
    };
}

async function buildEnrollmentsExport() {
    const [
        enrollments,
        people,
        groups,
        disciplines,
        levels
    ] = await Promise.all([
        fetchAllRows(
            "enrollments",
            "id,member_id,class_group_id,enrolled_at"
        ),
        fetchAllRows(
            "profiles",
            "id,first_name,last_name,email"
        ),
        fetchAllRows(
            "class_groups",
            "id,name,discipline_id,level_id"
        ),
        fetchAllRows(
            "disciplines",
            "id,name"
        ),
        fetchAllRows(
            "levels",
            "id,name"
        )
    ]);

    const peopleById = indexById(people);
    const groupsById = indexById(groups);
    const disciplinesById = indexById(disciplines);
    const levelsById = indexById(levels);

    const rows = enrollments.map((enrollment) => {
        const person = peopleById.get(
            enrollment.member_id
        );

        const group = groupsById.get(
            enrollment.class_group_id
        );

        return {
            id: enrollment.id,
            memberId: enrollment.member_id,
            memberFirstName: person?.first_name ?? null,
            memberLastName: person?.last_name ?? null,
            memberEmail: person?.email ?? null,
            classGroupId: enrollment.class_group_id,
            classGroupName: group?.name ?? null,
            discipline:
                disciplinesById.get(group?.discipline_id)?.name ?? null,
            level:
                levelsById.get(group?.level_id)?.name ?? null,
            enrolledAt: formatTimestamp(
                enrollment.enrolled_at
            )
        };
    });

    rows.sort((a, b) =>
        compareText(
            a.classGroupName,
            b.classGroupName
        ) ||
        compareText(
            a.memberLastName,
            b.memberLastName
        ) ||
        compareText(
            a.memberFirstName,
            b.memberFirstName
        )
    );

    return {
        itemName: "enrollment",
        columns: [...ENROLLMENT_COLUMNS],
        rows
    };
}

const SESSION_COLUMNS = Object.freeze([
    "id",
    "classGroupId",
    "classGroupName",
    "discipline",
    "level",
    "date",
    "startTime",
    "endTime",
    "instructor",
    "location",
    "status",
    "note",
    "startsAtUtc",
    "endsAtUtc"
]);

function toClubDateTime(value) {
    const dateTime = DateTime.fromISO(value, {
        setZone: true
    }).setZone(CLUB_TIME_ZONE);

    if (!dateTime.isValid) {
        throw new Error("Invalid session timestamp");
    }

    return dateTime;
}

async function buildSessionsExport(query) {
    if (
        !query.startUtc ||
        !query.endUtc
    ) {
        throw new Error(
            "Validated session date range required"
        );
    }

    const sessions = await fetchAllRows(
        "class_sessions",
        "id,class_group_id,instructor_id,starts_at,ends_at,status,note",
        (request) => request
            .gte("starts_at", query.startUtc)
            .lt("starts_at", query.endUtc)
    );

    if (sessions.length === 0) {
        return {
            itemName: "session",
            columns: [...SESSION_COLUMNS],
            rows: []
        };
    }

    const [
        groups,
        disciplines,
        levels,
        people
    ] = await Promise.all([
        fetchAllRows(
            "class_groups",
            "id,name,discipline_id,level_id,location"
        ),
        fetchAllRows(
            "disciplines",
            "id,name"
        ),
        fetchAllRows(
            "levels",
            "id,name"
        ),
        fetchAllRows(
            "profiles",
            "id,first_name,last_name"
        )
    ]);

    const groupsById = indexById(groups);
    const disciplinesById = indexById(disciplines);
    const levelsById = indexById(levels);
    const peopleById = indexById(people);

    sessions.sort((a, b) =>
        Date.parse(a.starts_at) -
        Date.parse(b.starts_at) ||
        compareText(a.id, b.id)
    );

    const rows = sessions.map((session) => {
        const group = groupsById.get(
            session.class_group_id
        );

        const instructor = peopleById.get(
            session.instructor_id
        );

        const localStart = toClubDateTime(
            session.starts_at
        );

        const localEnd = toClubDateTime(
            session.ends_at
        );

        return {
            id: session.id,
            classGroupId: session.class_group_id,
            classGroupName: group?.name ?? null,
            discipline:
                disciplinesById.get(group?.discipline_id)?.name ?? null,
            level:
                levelsById.get(group?.level_id)?.name ?? null,
            date: localStart.toISODate(),
            startTime: localStart.toFormat("HH:mm"),
            endTime: localEnd.toFormat("HH:mm"),
            instructor: fullName(instructor),
            location: group?.location ?? null,
            status: session.status,
            note: session.note ?? null,
            startsAtUtc: formatTimestamp(
                session.starts_at
            ),
            endsAtUtc: formatTimestamp(
                session.ends_at
            )
        };
    });

    return {
        itemName: "session",
        columns: [...SESSION_COLUMNS],
        rows
    };
}

async function buildExportTable(query) {
    switch (query.dataset) {
        case "members":
        case "instructors":
        case "admins":
            return buildPeopleExport(query.dataset);

        case "classGroups":
            return buildClassGroupsExport();

        case "enrollments":
            return buildEnrollmentsExport();

        case "sessions":
            return buildSessionsExport(query);

        default:
            throw new Error("Unsupported export dataset");
    }
}

async function downloadExport(req, res) {
    try {
        res.setHeader("Cache-Control", "no-store");

        if (!req.user?.id) {
            return res.status(401).json({
                success: false,
                message: "Authentication required."
            });
        }

        if (req.user.role !== "ADMIN") {
            return res.status(403).json({
                success: false,
                message: "Administrator access required."
            });
        }

        const now = DateTime.now();

        const query = validateExportQuery(
            req.query,
            now
        );

        if (!query.valid) {
            return res.status(422).json({
                error: "validation",
                fieldErrors: query.fieldErrors
            });
        }

        const table = await buildExportTable(query);

        const meta = {
            dataset: query.dataset,
            generatedAt: DateTime.utc().toISO(),
            timeZone: CLUB_TIME_ZONE
        };

        let content;

        switch (query.format) {
            case "csv":
                content = toCsv(table);
                break;

            case "xml":
                content = toXml(table, meta);
                break;

            case "json":
                content = toJson(table, meta);
                break;

            default:
                throw new Error(
                    "Unsupported export format"
                );
        }

        const today = now
            .setZone(CLUB_TIME_ZONE)
            .toISODate();

        const filename =
            `ehms-${query.dataset}-${today}.${query.format}`;

        const body = Buffer.from(content, "utf8");

        const details = {
            dataset: query.dataset,
            format: query.format,
            rows: table.rows.length
        };

        if (query.dataset === "sessions") {
            details.from = query.from;
            details.to = query.to;
        }

        const { error: auditError } = await supabase
            .from("audit_logs")
            .insert({
                actor_id: req.user.id,
                action: "export.download",
                entity_type: "Export",
                entity_id: null,
                details
            });

        if (auditError) {
            console.error(
                "Export audit insertion failed:",
                auditError.code || "unknown"
            );

            return res.status(500).json({
                error: "serverError"
            });
        }

        res.setHeader(
            "Content-Type",
            CONTENT_TYPES[query.format]
        );

        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${filename}"`
        );

        res.setHeader(
            "X-Content-Type-Options",
            "nosniff"
        );

        res.setHeader("Content-Length", body.length);

        res.status(200);

        return res.end(body);

    } catch (error) {
        console.error(
            "Export generation failed:",
            error.name,
            error.cause?.code || ""
        );

        return res.status(500).json({
            error: "serverError"
        });
    }
}

module.exports = {
    buildPeopleExport,
    buildClassGroupsExport,
    buildEnrollmentsExport,
    buildSessionsExport,
    buildExportTable,
    downloadExport
};
