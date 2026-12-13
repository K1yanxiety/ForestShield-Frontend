export const categories = [
  "TREE_CUTTING",
  "WASTE_DUMPING",
  "FALLEN_TREE",
  "FIRE_HAZARD",
];
export const label = (s) =>
  s === "COULD_NOT_ASSESS"
    ? "Unsafe / blocked access"
    : s === "ACCEPTED"
      ? "Accepted for investigation"
      : String(s || "Unrated")
          .toLowerCase()
          .replaceAll("_", " ")
          .replace(/^./, (c) => c.toUpperCase());
export const accounts = [
  {
    id: "admin1",
    full_name: "Demo Administrator",
    email: "accounts@demo.local",
    role: "ADMIN",
  },
  {
    id: "r1",
    full_name: "Demo Reporter",
    email: "reporter@demo.local",
    role: "REPORTER",
  },
  {
    id: "a1",
    full_name: "Demo Coordinator",
    email: "admin@demo.local",
    role: "COORDINATOR",
  },
  {
    id: "f1",
    full_name: "Demo Field Officer",
    email: "field@demo.local",
    role: "FIELD_PERSONNEL",
  },
];
export const seed = [
  {
    id: "demo-1",
    reference_no: "FS-DEMO-001",
    reporter_id: "r1",
    title: "Fallen tree across a trail",
    description: "A fallen tree is obstructing a community forest trail.",
    category: "FALLEN_TREE",
    barangay: "Taguibo",
    municipality: "Butuan City",
    latitude: 8.9475,
    longitude: 125.5408,
    status: "ACCEPTED",
    severity: "MEDIUM",
    photos: [],
    ai: "DEMO_ACCEPT",
    history: [
      { status: "SUBMITTED", date: "2026-11-25" },
      { status: "ACCEPTED", date: "2026-11-25" },
    ],
    updates: [],
  },
  {
    id: "demo-2",
    reference_no: "FS-DEMO-002",
    reporter_id: "r1",
    title: "Waste near a creek",
    description: "Several bags of waste were observed near the creek.",
    category: "WASTE_DUMPING",
    barangay: "Taguibo",
    municipality: "Butuan City",
    latitude: 8.95,
    longitude: 125.54,
    status: "UNDER_REVIEW",
    photos: [],
    ai: "DEMO_REVIEW",
    history: [{ status: "SUBMITTED", date: "2026-11-25" }],
    updates: [],
  },
];
export const mockApi = {
  load() {
    try {
      return JSON.parse(localStorage.getItem("forestshield-v2")) || null;
    } catch {
      return null;
    }
  },
  save(data) {
    localStorage.setItem("forestshield-v2", JSON.stringify(data));
  },
};
