// Returns ONE client's dashboard data, found by their private slug.
// Only client-safe fields are returned: no email, phone, address, fees, payment info or coach notes.

const NOTION = "https://api.notion.com/v1";
const VERSION = "2022-06-28";

const CLIENTS_DB = process.env.CLIENTS_DB_ID || "9748a349923a421e841e6a327e707565";
const CHECKINS_DB = process.env.CHECKINS_DB_ID || "43a468d54b75816d824bc968eba1b925";
const TESTS_DB = process.env.TESTS_DB_ID || "43a468d54b758103977be56278963708";

const SUPER6 = ["Mindset", "Energy", "Sleep", "Nutrition", "Training", "Recovery"];
const PERF = ["Speed", "Power", "Strength", "Fitness", "Skill"];

const json = (status, body, extra = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, max-age=60",
      "x-robots-tag": "noindex, nofollow",
      ...extra,
    },
  });

// ---- Notion property readers ----
const text = (p) => (p?.rich_text || p?.title || []).map((t) => t.plain_text).join("");
const sel = (p) => p?.select?.name ?? null;
const num = (p) => (typeof p?.number === "number" ? p.number : null);
const date = (p) => p?.date?.start ?? null;
const fileUrl = (p) => {
  const f = p?.files?.[0];
  return f ? (f.file?.url || f.external?.url || null) : null;
};
// Programme week worked out from the joined date when the Notion field is blank, so it never goes stale.
const weeksSince = (d) => {
  if (!d) return null;
  const days = Math.floor((Date.now() - new Date(d + "T00:00:00Z").getTime()) / 86400000);
  return days >= 0 ? Math.floor(days / 7) + 1 : null;
};
const ageFrom = (dob) => {
  if (!dob) return null;
  const b = new Date(dob), n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a;
};

async function notion(path, body) {
  const res = await fetch(`${NOTION}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.NOTION_TOKEN}`,
      "Notion-Version": VERSION,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Notion ${res.status}`);
  return res.json();
}

const DEMO = {
  client: {
    firstName: "Alex",
    fullName: "Alex Morgan",
    position: "Wing · Sample RFC",
    number: 11,
    age: 20,
    heightCm: 168,
    photo: null,
    phase: "Prime",
    block: "Sharpen",
    week: 9,
    joined: "2026-11-30",
    programmeEnd: "2027-05-30",
    longTermGoal: "Captain the side by junior year and be the fastest winger in the league.",
    inSeasonGoal: "Start every game on the wing and win my tackle contests.",
    targets: { calories: 2300, protein: 150, carbs: 260, fat: 70, water: 2.5 },
  },
  tests: [
    {
      label: "Baseline", date: "2026-11-30", weight: 70,
      super6: { mindset: 90, energy: 90, sleep: 50, nutrition: 30, training: 60, recovery: 70 },
      perf: { speed: 65, power: 60, strength: 62, fitness: 60, skill: 55 },
      metrics: [{ name: "Squat 1RM", result: "70kg" }, { name: "40m sprint", result: "6.1s" }, { name: "Bronco", result: "5:40" }],
    },
    {
      label: "Block 2 retest", date: "2027-01-25", weight: 69,
      super6: { mindset: 90, energy: 90, sleep: 70, nutrition: 65, training: 80, recovery: 75 },
      perf: { speed: 70, power: 68, strength: 72, fitness: 70, skill: 62 },
      metrics: [{ name: "Squat 1RM", result: "82kg" }, { name: "40m sprint", result: "5.9s" }, { name: "Bronco", result: "5:15" }],
    },
  ],
  checkins: [
    {
      date: "2026-12-14",
      week: 9,
      light: "Yellow",
      scores: { nutrition: 3, sleep: 2, performance: 4 },
      sessionsDone: 2,
      sessionsPlanned: 3,
      wins: "Two strong sessions in a busy week.\nHit protein at breakfast 5 days out of 7.",
      workOns: "Sleep was the weak spot with the Christmas socials.",
      phaseObjectives: "Prime phase: build the engine and strength base ready for the 7s season.",
      targets: {
        sleep: "Bedtime routine 30 mins earlier, working towards 7 hrs",
        water: "2L+ a day (not counting coffee or tea)",
        nutrition: "Breakfast every day, protein in every meal, log in MyFitnessPal",
        training: "Every session in the diary done",
      },
      focus: "Start with breakfast. Anything counts: yoghurt and fruit, toast and eggs, a shake and a banana.",
    },
    {
      date: "2026-12-07",
      week: 8,
      light: "Green",
      scores: { nutrition: 2, sleep: 3, performance: 3 },
      sessionsDone: 3,
      sessionsPlanned: 3,
      wins: "Full week of training done.",
      workOns: "Nutrition is still a guess.",
      phaseObjectives: "Ground week.",
      targets: { sleep: "", water: "", nutrition: "", training: "" },
      focus: "Log everything for the week.",
    },
  ],
};

export default async (req) => {
  const slug = (new URL(req.url).searchParams.get("slug") || "").trim();

  if (slug === "demo") return json(200, DEMO);

  // Slugs are long, random and unguessable. Reject anything else straight away.
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(slug)) return json(404, { error: "not_found" });
  if (!process.env.NOTION_TOKEN) return json(500, { error: "server_not_configured" });

  try {
    const found = await notion(`/databases/${CLIENTS_DB}/query`, {
      page_size: 1,
      filter: {
        and: [
          { property: "Dashboard slug", rich_text: { equals: slug } },
          { property: "Status", select: { equals: "Live" } },
        ],
      },
    });
    const page = found.results?.[0];
    if (!page) return json(404, { error: "not_found" });
    const p = page.properties;

    const cin = await notion(`/databases/${CHECKINS_DB}/query`, {
      page_size: 12,
      filter: {
        and: [
          { property: "Client", relation: { contains: page.id } },
          { property: "Show on dashboard", checkbox: { equals: true } },
        ],
      },
      sorts: [{ property: "Check-in date", direction: "descending" }],
    });

    const tq = await notion(`/databases/${TESTS_DB}/query`, {
      page_size: 20,
      filter: { property: "Client", relation: { contains: page.id } },
      sorts: [{ property: "Test date", direction: "ascending" }],
    });
    const lower = (k) => k.toLowerCase();
    const tests = (tq.results || []).map((r) => {
      const t = r.properties;
      const pick = (keys) => Object.fromEntries(keys.map((k) => [lower(k), num(t[k])]));
      return {
        label: sel(t["Test"]) || text(t["Name"]) || "Test",
        date: date(t["Test date"]),
        weight: num(t["Weight (kg)"]),
        super6: pick(SUPER6),
        perf: pick(PERF),
        metrics: [1, 2, 3]
          .map((i) => ({ name: text(t[`Metric ${i} name`]).trim(), result: text(t[`Metric ${i} result`]).trim() }))
          .filter((m) => m.name),
      };
    });

    const fullName = text(p["Name"]);
    const client = {
      firstName: fullName.split(" ")[0] || "there",
      fullName,
      position: text(p["Position / team"]),
      number: num(p["Shirt number"]),
      age: ageFrom(date(p["D.O.B"])),
      heightCm: num(p["Height (cm)"]),
      photo: fileUrl(p["Player photo"]),
      phase: sel(p["Current phase"]),
      block: sel(p["Current block"]),
      week: num(p["Programme week"]) ?? weeksSince(date(p["Joined"])),
      joined: date(p["Joined"]),
      surgeryDate: date(p["Surgery date"]),
      injury: text(p["Injury"]),
      programmeEnd: date(p["Programme end"]),
      longTermGoal: text(p["Long-term goal"]),
      inSeasonGoal: text(p["In-season goal"]),
      targets: {
        calories: num(p["Daily calories"]),
        protein: num(p["Daily protein (g)"]),
        carbs: num(p["Daily carbs (g)"]),
        fat: num(p["Daily fat (g)"]),
        water: num(p["Water target (L)"]),
      },
    };

    const checkins = (cin.results || []).map((r) => {
      const c = r.properties;
      return {
        date: date(c["Check-in date"]),
        week: num(c["Programme week"]),
        light: sel(c["Traffic light"]),
        scores: {
          nutrition: num(c["Nutrition score"]),
          sleep: num(c["Sleep score"]),
          performance: num(c["Performance score"]),
        },
        sessionsDone: num(c["Sessions done"]),
        sessionsPlanned: num(c["Sessions planned"]),
        wins: text(c["Wins"]),
        workOns: text(c["Work ons"]),
        phaseObjectives: text(c["Phase objectives"]),
        targets: {
          sleep: text(c["Sleep target"]),
          water: text(c["Water target"]),
          nutrition: text(c["Nutrition target"]),
          training: text(c["Training target"]),
        },
        focus: text(c["Focus points"]),
      };
    });

    return json(200, { client, checkins, tests });
  } catch (e) {
    return json(502, { error: "upstream_error" });
  }
};
