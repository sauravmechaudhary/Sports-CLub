import { addDays, startOfWeek, todayInClubTime } from "@/lib/time";

import { generateSessions } from "./recurrence";

/** Every demo account uses this password (listed in .env.example). */
export const DEMO_PASSWORD = "Password123!";

const DISCIPLINES = [
  [
    "German Longsword",
    "Two-handed sword fencing based on the Liechtenauer tradition.",
  ],
  [
    "Bolognese Sidesword",
    "Single-handed sword from 16th-century Bologna, often with buckler.",
  ],
  ["Rapier", "Civilian thrusting sword of the 16th and 17th centuries."],
  ["Sabre", "Military sabre fencing from 18th- and 19th-century manuals."],
  ["Messer", "Single-edged long knife from German fight books."],
  ["Gekiken", "Japanese sword-fencing tradition from the Meiji era."],
  [
    "Historical Wrestling",
    "Grappling and throws from historical European sources.",
  ],
];

const LEVELS = [
  ["Beginner", 1],
  ["Intermediate", 2],
  ["Advanced", 3],
];

const ADMIN = ["Anna", "Lehtonen"];
const INSTRUCTORS = [
  ["Mikko", "Virtanen"],
  ["Elina", "Korhonen"],
  ["Jari", "Nieminen"],
];
const MEMBERS = [
  ["Aino", "Mäkinen"],
  ["Eetu", "Hämäläinen"],
  ["Sofia", "Laine"],
  ["Juho", "Heikkinen"],
  ["Emilia", "Koskinen"],
  ["Onni", "Järvinen"],
  ["Helmi", "Lehtinen"],
  ["Leevi", "Saarinen"],
  ["Venla", "Salminen"],
  ["Elias", "Heinonen"],
  ["Iida", "Niemi"],
  ["Aleksi", "Kinnunen"],
  ["Ella", "Salonen"],
  ["Niilo", "Turunen"],
  ["Pihla", "Tuominen"],
  ["Väinö", "Rantanen"],
  ["Lotta", "Karjalainen"], // 17 active members above
  ["Otto", "Jokinen"], // pending
  ["Kerttu", "Mattila"], // pending
  ["Eino", "Savolainen"], // paused
];

const pad = (n, length = 2) => String(n).padStart(length, "0");

/**
 * Demo data like the original seed script: 1 admin, 3 instructors, 20 members
 * (2 pending, 1 paused), 7 disciplines, 3 levels and 5 class groups with four weeks of
 * sessions starting this week, including one cancelled session and one substitute.
 */
export function createSeedData() {
  let counter = 0;
  const id = (prefix) => `${prefix}_seed${pad(++counter, 4)}`;
  const now = new Date().toISOString();

  const db = {
    users: [],
    disciplines: [],
    levels: [],
    interests: [],
    groups: [],
    groupInstructors: [],
    enrollments: [],
    rules: [],
    sessions: [],
    auditLog: [],
    authTokens: [],
    passwordTokens: [],
  };

  const disciplines = Object.fromEntries(
    DISCIPLINES.map(([name, description]) => {
      const discipline = { id: id("dis"), name, description };
      db.disciplines.push(discipline);
      return [name, discipline];
    }),
  );
  const levels = Object.fromEntries(
    LEVELS.map(([name, sortOrder]) => {
      const level = { id: id("lvl"), name, sortOrder };
      db.levels.push(level);
      return [name, level];
    }),
  );

  function person([firstName, lastName], email, role, status = "ACTIVE") {
    const n = db.users.length;
    const user = {
      id: id("usr"),
      firstName,
      lastName,
      email,
      phone: `+358 40 ${100 + n} ${pad((n * 379) % 10000, 4)}`,
      password: DEMO_PASSWORD, // mock only: a real backend stores a password hash
      role,
      status,
      dateOfBirth: `${1966 + ((n * 7) % 38)}-${pad(1 + ((n * 5) % 12))}-${pad(1 + ((n * 11) % 28))}`,
      emergencyContact: `${MEMBERS[(n + 5) % MEMBERS.length][0]} ${lastName}, +358 50 ${200 + n} ${pad((n * 911) % 10000, 4)}`,
      gdprConsentAt: now,
      approvedAt: status === "PENDING" ? null : now,
      createdAt: now,
    };
    db.users.push(user);
    return user;
  }

  person(ADMIN, "admin@ehms.test", "ADMIN");
  const [mikko, elina, jari] = INSTRUCTORS.map((name, i) =>
    person(name, `instructor${i + 1}@ehms.test`, "INSTRUCTOR"),
  );
  const members = MEMBERS.map((name, i) =>
    person(
      name,
      `member${pad(i + 1)}@ehms.test`,
      "MEMBER",
      i < 17 ? "ACTIVE" : i < 19 ? "PENDING" : "PAUSED",
    ),
  );

  // People waiting for approval said what they would like to train.
  db.interests.push(
    {
      userId: members[17].id,
      disciplineId: disciplines["German Longsword"].id,
    },
    { userId: members[18].id, disciplineId: disciplines["Sabre"].id },
    { userId: members[18].id, disciplineId: disciplines["Rapier"].id },
  );

  const seasonStart = addDays(startOfWeek(todayInClubTime()), -8 * 7);
  const plans = [
    {
      name: "Longsword Beginner Course",
      discipline: "German Longsword",
      level: "Beginner",
      description:
        "Ten-week introduction to longsword fencing. Loaner gear available.",
      instructors: [mikko],
      slots: [
        [1, "18:00", "19:30", mikko],
        [3, "18:00", "19:30", mikko],
      ],
      members: members.slice(0, 6),
    },
    {
      name: "Longsword Intermediate",
      discipline: "German Longsword",
      level: "Intermediate",
      description:
        "Technique and sparring for members who have finished the beginner course.",
      instructors: [mikko, elina],
      slots: [
        [2, "18:00", "20:00", mikko],
        [4, "18:00", "20:00", elina],
      ],
      members: members.slice(6, 14),
    },
    {
      name: "Bolognese Sidesword",
      discipline: "Bolognese Sidesword",
      level: "Intermediate",
      description: "Sidesword and buckler following Marozzo and Manciolino.",
      instructors: [elina],
      slots: [[3, "19:30", "21:00", elina]],
      members: members.slice(9, 15),
    },
    {
      name: "Sabre",
      discipline: "Sabre",
      level: "Intermediate",
      description: "Military sabre drills and bouting.",
      instructors: [jari],
      slots: [[7, "12:00", "14:00", jari]],
      // Elina teaches elsewhere but trains sabre as a student.
      members: [...members.slice(12, 17), members[19], elina],
    },
    {
      name: "Advanced Longsword",
      discipline: "German Longsword",
      level: "Advanced",
      description: "Competition preparation and advanced plays.",
      instructors: [jari, mikko],
      slots: [[5, "18:00", "20:00", jari]],
      members: members.slice(13, 17),
    },
  ];

  const groups = plans.map((plan) => {
    const group = {
      id: id("grp"),
      name: plan.name,
      description: plan.description,
      location: "Suvilahdenkatu 10, Helsinki",
      isActive: true,
      disciplineId: disciplines[plan.discipline].id,
      levelId: levels[plan.level].id,
      createdAt: now,
    };
    db.groups.push(group);
    for (const instructor of plan.instructors) {
      db.groupInstructors.push({
        classGroupId: group.id,
        instructorId: instructor.id,
      });
    }
    for (const member of plan.members) {
      db.enrollments.push({
        id: id("enr"),
        memberId: member.id,
        classGroupId: group.id,
        enrolledAt: now,
      });
    }
    for (const [weekday, startTime, endTime, instructor] of plan.slots) {
      db.rules.push({
        id: id("rul"),
        classGroupId: group.id,
        weekday,
        startTime,
        endTime,
        validFrom: seasonStart,
        validUntil: null,
        instructorId: instructor.id,
      });
    }
    return group;
  });

  const weekStart = startOfWeek(todayInClubTime());
  const { created } = generateSessions(
    db,
    db.rules,
    weekStart,
    addDays(weekStart, 4 * 7 - 1),
    id,
  );
  db.sessions.sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  // A cancelled session and a substitute instructor, so both show up in the calendars.
  const sabreSessions = db.sessions.filter(
    (s) => s.classGroupId === groups[3].id,
  );
  if (sabreSessions[2]) {
    sabreSessions[2].status = "CANCELLED";
    sabreSessions[2].note = "Hall booked for a tournament.";
  }
  const intermediateThursdays = db.sessions.filter(
    (s) => s.classGroupId === groups[1].id && s.instructorId === elina.id,
  );
  if (intermediateThursdays[1]) {
    intermediateThursdays[1].instructorId = jari.id;
    intermediateThursdays[1].note = "Jari substitutes for Elina.";
  }

  db.auditLog.push({
    id: id("aud"),
    actorId: null,
    action: "seed.run",
    entityType: "Database",
    entityId: null,
    details: { sessions: created },
    createdAt: now,
  });

  return db;
}
