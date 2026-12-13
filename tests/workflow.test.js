import test from "node:test";
import assert from "node:assert/strict";
import { createPinia, setActivePinia } from "pinia";
import { useForestStore } from "../stores/forest.js";
import { checklists } from "../services/inspection.js";
import { screen } from "../services/screen.js";

const form = {
  title: "Creek",
  category: "WASTE_DUMPING",
  description: "Bags",
  answer: "Plastic",
  confirmed: true,
  latitude: 8.95,
  longitude: 125.54,
  municipality: "Example",
};
const area = { ...form, name: "Example", radius: 15 };
const photos = [{ name: "example" }];
function demo() {
  setActivePinia(createPinia());
  const s = useForestStore();
  s.save = () => {};
  s.area = area;
  s.incidents = [];
  s.login("r1");
  return s;
}
test("screening routes outage, ambiguity, duplicates and no photo to review", () => {
  for (const result of [
    screen(form, photos, area, [], false),
    screen({ ...form, description: "Unsure" }, photos, area, []),
    screen(form, photos, area, [form]),
    screen(form, [], area, []),
  ])
    assert.equal(result.status, "UNDER_REVIEW");
});
test("correction keeps the case reference and appends history", () => {
  const s = demo();
  const i = s.submit({ ...form, answer: "Unknown" }, photos);
  const ref = i.reference_no;
  assert.equal(i.status, "NEEDS_CORRECTION");
  const corrected = s.submit(form, photos, i.id);
  assert.equal(corrected.reference_no, ref);
  assert.equal(corrected.status, "ACCEPTED");
  assert.equal(corrected.history.length, 4);
});
for (const outcome of [
  "RESOLVED",
  "REFERRAL_REQUESTED",
  "NOT_OBSERVED",
  "COULD_NOT_ASSESS",
  "FOLLOW_UP",
]) {
  test(outcome + " respects office, scheduling and closure rights", () => {
    const s = demo();
    s.submit(form, []);
    const i = s.visible[0];
    s.login("admin1");
    assert.equal(s.visible.length, 0);
    assert.throws(() => s.transition(i, "ACCEPTED"));
    s.login("a1");
    s.user.office = 2;
    assert.equal(s.visible.length, 0);
    assert.throws(() => s.transition(i, "ACCEPTED"));
    s.user.office = 1;
    s.transition(i, "ACCEPTED");
    s.assign(i, "f1", "Check site", "2025-01-01", "2025-01-02");
    s.login("f1");
    s.taskChange(i, "ACKNOWLEDGED");
    s.taskChange(i, "ONGOING");
    const time = "2025-01-01";
    s.recordVisit(i, {
      visited_at: time,
      access: outcome === "COULD_NOT_ASSESS" ? "UNSAFE" : "SAFE",
      site: "Creek",
      outcome,
      findings: "Bags",
      action: "Recorded",
      summary: "Checked site",
      referral_to: "Office",
      checks: Object.fromEntries(
        checklists[i.category].map((q) => [q, "NOT_ASSESSED"]),
      ),
      photos: ["INSPECTION", "RESOLUTION"].map((kind) => ({
        kind,
        caption: "Site",
        taken_at: time,
        url: "data:image/jpeg;base64,AA==",
      })),
    });
    assert.throws(() => s.disposition(i, "RESOLVED", "Reviewed"));
    if (outcome === "FOLLOW_UP") {
      assert.equal(i.status, "IN_PROGRESS");
      assert.throws(() => s.taskChange(i, "ONGOING"));
      s.login("a1");
      s.scheduleFollowUp(i, "2099-01-01", "2099-01-02");
      s.login("f1");
      s.taskChange(i, "ONGOING");
      assert.equal(i.task_status, "ONGOING");
    } else {
      assert.equal(i.status, "PENDING_DISPOSITION");
      s.login("a1");
      assert.throws(() => s.disposition(i, "RESOLVED", ""));
      s.disposition(i, "INSUFFICIENT_EVIDENCE", "Reviewed");
      assert.equal(i.status, "CLOSED");
    }
  });
}
