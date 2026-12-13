<script setup>
import { prompts } from "~/services/screen";
const start = {
  REPORTER: "reports",
  COORDINATOR: "review",
  FIELD_PERSONNEL: "operations",
  ADMIN: "users",
};
const nextSteps = {
  ACCEPTED:
    "Your report is ready for investigation. The coordinator will assign an officer.",
  ASSIGNED: "An officer has been assigned to check the site.",
  IN_PROGRESS: "Field work is underway. You can check back here for updates.",
  PENDING_DISPOSITION:
    "The coordinator will review the field findings and decide how to close the case.",
  CLOSED: "The coordinator has closed this report.",
  NOT_ACCEPTED: "The coordinator decided against investigation.",
};

import { taskStatus } from "~/services/assignment";
import { categories, label } from "~/services/mock";
const store = useForestStore();
const page = ref("reports"),
  selected = ref(null),
  error = ref(""),
  notice = ref(""),
  search = ref(""),
  filter = ref(""),
  detailSource = ref("reports"),
  files = ref([]),
  notes = ref(""),
  assignee = ref("f1"),
  instructions = ref("");
const reasonChoice = ref("");
const intakeSource = ref("PHONE");
const reviewReasons = [
  "Clarify the map pin or nearest landmark.",
  "Describe what you observed and when.",
  "Explain what the attached photo shows.",
  "Other",
];
const assignmentTemplates = {
  TREE_CUTTING:
    "Confirm the location and record visible signs of cutting from a safe position.",
  WASTE_DUMPING:
    "Confirm the location and record the visible type and extent of the waste.",
  FALLEN_TREE: "Confirm the location and document what the tree obstructs.",
  FIRE_HAZARD:
    "Record the reported condition and whether the site can be safely assessed.",
};
const scheduled = ref(""),
  due = ref("");
function assignTask() {
  try {
    if (incident.value.follow_up_pending)
      store.scheduleFollowUp(incident.value, scheduled.value, due.value);
    else
      store.assign(
        incident.value,
        assignee.value,
        instructions.value,
        scheduled.value,
        due.value,
      );
    error.value = "";
    scheduled.value = "";
    due.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
const config = useRuntimeConfig();
const pilot = computed(() => store.area?.name || config.public.pilotArea);
const step = ref(0),
  editing = ref(null),
  busy = ref(false),
  reviewReason = ref("");
const stages = ["Evidence", "Details", "Location", "Review"];
const blank = () => ({
  municipality: pilot.value,
  title: "",
  description: "",
  category: "",
  barangay: "",
  location_description: "",
  latitude: null,
  longitude: null,
  occurred_at: "",
  answer: "",
  confirmed: false,
});
const form = reactive(blank());
onMounted(() => {
  store.init(config.public);
  if (store.user) login(store.user.id);
});
watch(
  () => [form.latitude, form.longitude],
  () => (form.confirmed = false),
  { flush: "sync" },
);
watch(
  () => form.category,
  () => (form.answer = ""),
  { flush: "sync" },
);
const role = computed(() => store.user?.role);
const nav = computed(() =>
  role.value === "REPORTER"
    ? [
        ["submit", "Submit incident"],
        ["reports", "My reports"],
      ]
    : role.value === "ADMIN"
      ? [["users", "Accounts and coverage"]]
      : role.value === "COORDINATOR"
        ? [
            ["submit", "Log a report"],
            ["reports", "All incidents"],
            ["review", "Review queue"],
            ["dispositions", "Disposition queue"],
            ["accepted", "Assignment queue"],
            ["operations", "Operations board"],
            ["map", "Incident map"],
          ]
        : [
            ["operations", "My task board"],
            ["submit", "Log patrol observation"],
            ["reports", "My reports and assignments"],
          ],
);
const rows = computed(() =>
  store.visible.filter(
    (i) =>
      (page.value !== "review" || i.status === "UNDER_REVIEW") &&
      (page.value !== "dispositions" || i.status === "PENDING_DISPOSITION") &&
      (page.value !== "accepted" ||
        i.status === "ACCEPTED" ||
        i.follow_up_pending) &&
      (!filter.value || i.status === filter.value) &&
      `${i.title} ${i.reference_no} ${i.barangay}`
        .toLowerCase()
        .includes(search.value.toLowerCase()),
  ),
);
const incident = computed(() =>
  store.visible.find((i) => i.id === selected.value),
);
function go(p) {
  if (p === "submit") {
    step.value = 0;
  }
  page.value = p;
  selected.value = null;
  error.value = "";
  notice.value = "";
  filter.value = "";
  search.value = "";
}
function login(id) {
  Object.assign(form, blank());
  files.value = [];
  editing.value = null;
  store.login(id);
  go(start[store.user.role]);
}
function open(i, source = page.value) {
  detailSource.value = source;
  reviewReason.value = "";
  reasonChoice.value = "";
  assignee.value =
    store.users.find(
      (u) => u.office === store.user.office && u.role === "FIELD_PERSONNEL",
    )?.id || "";
  instructions.value = assignmentTemplates[i.category] || "";
  scheduled.value = "";
  due.value = "";
  selected.value = i.id;
  page.value = "detail";
  notes.value = "";
  error.value = "";
}
async function upload(e) {
  const list = Array.from(e.target.files);
  e.target.value = "";
  error.value = "";
  if (
    list.length + files.value.length > 5 ||
    list.some(
      (f) =>
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 5242880,
    )
  ) {
    error.value = "Use up to five JPEG, PNG or WebP photos, 5 MB each.";
    return;
  }
  busy.value = true;
  try {
    const photos = [];
    for (const file of list) {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      photos.push({
        name: file.name,
        url: canvas.toDataURL("image/jpeg", 0.68),
      });
    }
    files.value.push(...photos);
  } catch {
    error.value = "Could not open this photo. Try a different image.";
  } finally {
    busy.value = false;
  }
}
function locate() {
  if (!navigator.geolocation) {
    error.value = "Location unavailable";
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (p) => {
      form.latitude = +p.coords.latitude.toFixed(6);
      form.longitude = +p.coords.longitude.toFixed(6);
    },
    () =>
      (error.value = "Location permission denied. Enter coordinates manually."),
  );
}
function validateStep(n) {
  error.value = "";
  if (
    n === 1 &&
    (!form.title.trim() || !form.description.trim() || !form.category)
  )
    error.value =
      "Enter a title, select a category and describe what you observed.";
  if (
    n === 2 &&
    (!form.barangay.trim() ||
      !form.municipality.trim() ||
      typeof form.latitude !== "number" ||
      typeof form.longitude !== "number" ||
      !Number.isFinite(form.latitude) ||
      !Number.isFinite(form.longitude) ||
      Math.abs(form.latitude) > 90 ||
      Math.abs(form.longitude) > 180)
  )
    error.value = "Enter the locality, barangay and valid coordinates.";
  if (n === 1 && !error.value && !form.answer.trim())
    error.value = prompts[form.category];
  if (n === 2 && !error.value && !form.confirmed)
    error.value = "Confirm the incident pin before continuing.";
  return !error.value;
}
function next() {
  if (validateStep(step.value)) step.value++;
}
function saveDraft() {
  try {
    localStorage.setItem(
      "fs-draft-" + store.user.id,
      JSON.stringify({
        form: { ...form },
        source: intakeSource.value,
        editing: editing.value,
      }),
    );
    notice.value = "Text draft saved on this device. Photos are not saved.";
  } catch {
    error.value = "Unable to save draft.";
  }
}
function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem("fs-draft-" + store.user.id));
    if (!d) {
      notice.value = "No saved draft.";
      return;
    }
    Object.assign(form, blank(), d.form);
    intakeSource.value = d.source || "PHONE";
    editing.value = d.editing || null;
    files.value = [];
    step.value = 0;
    notice.value = "Draft restored. Please attach photos again.";
  } catch {
    error.value = "Unable to restore draft.";
  }
}
async function submit() {
  for (let n = 0; n < 3; n++) {
    if (!validateStep(n)) {
      step.value = n;
      return;
    }
  }
  busy.value = true;
  try {
    const i = store.submit(
      { ...form },
      files.value,
      editing.value,
      role.value === "COORDINATOR" ? intakeSource.value : undefined,
    );
    Object.assign(form, blank());
    files.value = [];
    editing.value = null;
    localStorage.removeItem("fs-draft-" + store.user.id);
    open(i, "reports");
  } catch (e) {
    error.value = e.message || "Unable to save demo report.";
  } finally {
    busy.value = false;
  }
}
function change(s) {
  try {
    if (
      ["NOT_ACCEPTED", "NEEDS_CORRECTION"].includes(s) &&
      !reviewReason.value.trim()
    )
      throw Error("Enter a reason first.");
    store.transition(incident.value, s, reviewReason.value);
    reviewReason.value = "";
    error.value = "";
  } catch (e) {
    error.value = e.message;
  }
}
function revise() {
  Object.assign(
    form,
    blank(),
    Object.fromEntries(
      Object.keys(blank())
        .filter((k) => incident.value[k] != null)
        .map((k) => [k, incident.value[k]]),
    ),
  );
  files.value = [...(incident.value.photos || [])];
  if (role.value === "COORDINATOR")
    intakeSource.value = incident.value.intake_source;
  editing.value = incident.value.id;
  page.value = "submit";
  step.value = 0;
  selected.value = null;
  notice.value = "Correct the existing report and submit it again.";
}
function addUpdate() {
  if (notes.value.trim()) {
    store.update(incident.value, notes.value.trim());
    notes.value = "";
  }
}
</script>
<template>
  <SignIn v-if="!store.user" @sign-in="login" />
  <div v-else class="shell">
    <header class="masthead"><div class="brand">ForestShield</div><div class="mast-context"><span>{{ pilot }}</span><span>{{ label(role) }}</span></div></header>
    <aside>
      <nav>
        <button
          v-for="n in nav"
          :key="n[0]"
          :class="{ active: page === n[0] }"
          @click="go(n[0])"
        >
          {{ n[1] }}
        </button>
      </nav>
      <div class="account">
        <strong>{{ store.user.full_name }}</strong><small>Demo account</small
        ><button @click="store.logout()">Sign out</button>
      </div>
    </aside>
    <main class="workspace">
      <Administration v-if="role === 'ADMIN'" />
      <section
        v-else-if="
          page === 'submit' &&
          ['REPORTER', 'COORDINATOR', 'FIELD_PERSONNEL'].includes(role)
        "
      >
        <h1>Submit an incident</h1>
        <p class="intake-safety">
          For non-emergencies only. If anyone is in immediate danger, contact
          emergency services. Stay at a safe distance.
        </p>
        <p v-if="editing">
          {{ store.visible.find((i) => i.id === editing)?.reference_no }} ·
          {{
            store.visible.find((i) => i.id === editing)?.history.at(-1)?.reason
          }}
        </p>
        <form
          class="panel form"
          @submit.prevent="step === 3 ? submit() : next()"
        >
          <div class="wizard-progress">
            <span
              v-for="(stage, i) in stages"
              :class="{ current: i === step, complete: i < step }"
              >{{ i + 1 }}. {{ stage }}</span
            >
          </div>
          <div class="draft-actions">
            <button type="button" class="secondary" @click="saveDraft">
              Save text draft</button
            ><button type="button" class="link" @click="loadDraft">
              Restore draft
            </button>
          </div>
          <div v-if="step === 1">
            <h2>Incident details</h2>
            <label v-if="role === 'COORDINATOR'"
              >Intake source<select v-model="intakeSource">
                <option value="PHONE">Phone</option>
                <option value="WALK_IN">Walk-in</option>
              </select></label
            ><label
              >Title<input
                v-model="form.title"
                maxlength="150"
                required /></label
            ><label
              >Category<select v-model="form.category" required>
                <option value="">Select category</option>
                <option v-for="c in categories" :value="c">
                  {{ label(c) }}
                </option>
              </select></label
            ><label
              >What did you observe?<textarea
                v-model="form.description"
                maxlength="5000"
                required
                rows="4"
              /></label
            ><label v-if="form.category"
              >{{ prompts[form.category]
              }}<input
                v-model="form.answer"
                required
                placeholder="If unsure, enter Unknown" /></label
            ><label
              >When did it occur? Leave blank if unknown.<input
                type="datetime-local"
                v-model="form.occurred_at"
            /></label>
          </div>
          <div v-if="step === 2">
            <h2>Location</h2>
            <label
              >Municipality / city<input
                v-model="form.municipality"
                required /></label
            ><small
              >Current pilot: {{ pilot }}. Pins near or beyond the service area
              go to review.</small
            ><label>Barangay<input v-model="form.barangay" required /></label
            ><label>Landmark<input v-model="form.location_description" /></label
            ><button type="button" class="secondary" @click="locate">
              Use device location
            </button>
            <div class="twocol">
              <label
                >Latitude<input
                  type="number"
                  step="any"
                  v-model.number="form.latitude"
                  required /></label
              ><label
                >Longitude<input
                  type="number"
                  step="any"
                  v-model.number="form.longitude"
                  required
              /></label>
            </div>
            <IncidentMap
              :latitude="form.latitude"
              :longitude="form.longitude"
              editable
              @pick="
                (p) => {
                  form.latitude = p.lat;
                  form.longitude = p.lng;
                }
              "
            /><small>Tap the map or enter coordinates.</small
            ><label class="check"
              ><input type="checkbox" v-model="form.confirmed" />I confirm this
              pin marks the incident location.</label
            >
          </div>
          <div v-if="step === 0">
            <h2>Evidence</h2>
            <label
              >Photos (optional) · Up to 5 JPEG, PNG or WebP files, 5 MB
              each<input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                @change="upload"
            /></label>
            <div class="photos">
              <div v-for="(f, i) in files" :key="i">
                <img :src="f.url" :alt="f.name" /><button
                  type="button"
                  class="link"
                  @click="files.splice(i, 1)"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
          <div v-if="step === 3">
            <h2>Review report</h2>
            <p>
              <strong>{{ form.title }}</strong> · {{ label(form.category) }}
            </p>
            <p>{{ form.description }}</p>
            <p>
              {{ form.barangay }}, {{ form.municipality }} ·
              {{ form.latitude }}, {{ form.longitude }}
            </p>
            <p>{{ files.length }} photo(s) attached</p>
            <p>{{ prompts[form.category] }} {{ form.answer }}</p>
          </div>
          <p v-if="error" role="alert" class="error">{{ error }}</p>
          <p v-if="notice" role="status">{{ notice }}</p>
          <div class="wizard-actions">
            <button
              v-if="step > 0"
              type="button"
              class="secondary"
              @click="
                step--;
                error = '';
              "
            >
              Back</button
            ><button
              v-if="step < 3"
              type="button"
              :disabled="busy"
              @click="next"
            >
              Continue</button
            ><button v-else :disabled="busy">
              {{ busy ? "Submitting…" : "Submit report" }}
            </button>
          </div>
        </form>
      </section>
      <section v-else-if="page === 'detail' && incident">
        <button class="link" @click="go(detailSource)">← Back</button>
        <p>{{ incident.reference_no }}</p>
        <h1>{{ incident.title }}</h1>
        <StatusBadge :status="incident.status" />
        <section class="callout" role="status">
          <h2>What happens next</h2>
          <p>
            {{
              incident.follow_up_pending
                ? "The coordinator will schedule another visit."
                : nextSteps[incident.status] ||
                  incident.history.at(-1)?.reason ||
                  "A coordinator will check this report."
            }}
          </p>
          <p v-if="incident.status === 'ACCEPTED'">
            Acceptance starts an investigation. A violation has yet to be
            established.
          </p>
          <button
            v-if="
              (incident.intake_by === store.user.id ||
                incident.reporter_id === store.user.id) &&
              incident.status === 'NEEDS_CORRECTION'
            "
            @click="revise"
          >
            Correct this report
          </button>
        </section>
        <button
          v-if="
            role === 'COORDINATOR' &&
            incident.status === 'ACCEPTED' &&
            detailSource !== 'accepted'
          "
          class="link"
          @click="go('accepted')"
        >
          Open Assignment queue →
        </button>
        <button
          v-if="
            role === 'COORDINATOR' &&
            incident.status === 'UNDER_REVIEW' &&
            detailSource !== 'review'
          "
          class="link"
          @click="go('review')"
        >
          Open Review queue →
        </button>
        <div class="detailgrid">
          <div class="panel">
            <h2>Incident information</h2>
            <p>{{ incident.description }}</p>
            <p v-if="incident.answer">
              {{ prompts[incident.category] }} {{ incident.answer }}
            </p>
            <p>
              {{ label(incident.category) }} · {{ incident.barangay }},
              {{ incident.municipality }}
            </p>
            <p>{{ incident.location_description }}</p>
            <p>{{ incident.latitude }}, {{ incident.longitude }}</p>
            <div class="photos">
              <img v-for="f in incident.photos" :src="f.url" :alt="f.name" />
            </div>
            <h2>Investigation updates</h2>
            <p v-if="!incident.updates.length">No updates yet.</p>
            <p v-for="u in incident.updates">
              {{ u.notes }}
              <small>{{ new Date(u.date).toLocaleString() }}</small>
            </p>
          </div>
          <div class="panel">
            <h2>Status history</h2>
            <div v-for="h in incident.history" class="timeline">
              <StatusBadge :status="h.status" /><small>{{
                new Date(h.date).toLocaleString()
              }}</small>
              <p
                v-if="
                  h.reason && (role !== 'REPORTER' || h.status !== 'ASSIGNED')
                "
              >
                {{ h.reason }}
              </p>
            </div>
          </div>
        </div>
        <div
          class="panel actions"
          v-if="
            role === 'COORDINATOR' &&
            detailSource === 'review' &&
            incident.status === 'UNDER_REVIEW'
          "
        >
          <h2>Review report</h2>
          <label
            >Suggested reason
            <select
              v-model="reasonChoice"
              @change="
                reviewReason = reasonChoice === 'Other' ? '' : reasonChoice
              "
            >
              <option value="">Choose a reason</option>
              <option v-for="reason in reviewReasons" :key="reason">
                {{ reason }}
              </option>
            </select>
          </label>
          <label
            >Message to reporter<textarea
              v-model="reviewReason"
              placeholder="Required for correction or rejection"
            />
          </label>
          <p v-if="error" class="error">{{ error }}</p>
          <button @click="change('ACCEPTED')">Accept for investigation</button
          ><button class="secondary" @click="change('NEEDS_CORRECTION')">
            Request correction</button
          ><button class="danger" @click="change('NOT_ACCEPTED')">
            Do not accept
          </button>
        </div>
        <div
          class="panel"
          v-if="
            role === 'COORDINATOR' &&
            detailSource === 'accepted' &&
            (incident.status === 'ACCEPTED' || incident.follow_up_pending)
          "
        >
          <h2>
            {{
              incident.follow_up_pending
                ? "Schedule follow-up"
                : "Assign field personnel"
            }}
          </h2>
          <template v-if="!incident.follow_up_pending">
            <label
              >Instructions template
              <select @change="instructions = $event.target.value">
                <option value="">Write custom instructions</option>
                <option :value="assignmentTemplates[incident.category]">
                  Use the category checklist
                </option>
              </select> </label
            ><label
              >Officer<select v-model="assignee">
                <option
                  v-for="u in store.users.filter(
                    (u) =>
                      u.role === 'FIELD_PERSONNEL' &&
                      u.office === store.user.office,
                  )"
                  :value="u.id"
                >
                  {{ u.full_name }}
                </option>
              </select></label
            ><label>Instructions<textarea v-model="instructions" /></label
          ></template>
          <div class="twocol">
            <label
              >Scheduled visit<input
                type="datetime-local"
                v-model="scheduled" /></label
            ><label>Due by<input type="datetime-local" v-model="due" /></label>
          </div>
          <p v-if="error" class="error">{{ error }}</p>
          <button @click="assignTask">
            {{
              incident.follow_up_pending
                ? "Save follow-up schedule"
                : "Assign incident"
            }}
          </button>
        </div>
        <FieldDirections
          v-if="
            role === 'FIELD_PERSONNEL' && incident.assignee === store.user.id
          "
          :key="incident.id"
          :incident="incident"
        /><AssignmentProgress
          v-if="incident.assignee && role !== 'REPORTER'"
          :key="incident.id"
          :incident="incident"
        /><FieldVisitHistory
          :key="incident.id"
          :incident="incident"
          :internal="role !== 'REPORTER'"
          :can-close="detailSource === 'dispositions'"
        /><FieldInvestigation
          v-if="
            role === 'FIELD_PERSONNEL' &&
            incident.assignee === store.user.id &&
            taskStatus(incident) === 'ONGOING'
          "
          :key="incident.id"
          :incident="incident"
        />
      </section>
      <section v-else-if="page === 'operations' && role !== 'REPORTER'">
        <AssignmentBoard
          :items="store.visible.filter((i) => i.assignee)"
          @open="open"
        />
      </section>
      <section v-else-if="page === 'map' && role === 'COORDINATOR'">
        <h1>Incident map</h1>
        <p>
          Explore the locations of demo reports. Markers are not verified
          environmental violations.
        </p>
        <IncidentMap :incidents="store.visible" @open="open" /><IncidentList
          :items="store.visible"
          @open="open"
        />
      </section>
      <section v-else>
        <h1>
          {{
            page === "review"
              ? "Review queue"
              : page === "dispositions"
                ? "Disposition queue"
                : page === "accepted"
                  ? "Assignment queue"
                  : role === "FIELD_PERSONNEL"
                    ? "My reports and assignments"
                    : role === "COORDINATOR"
                      ? "All incidents"
                      : "My reports"
          }}
        </h1>
        <p class="list-intro">{{ page === 'review' ? 'Check reports that need a decision before field work can start.' : page === 'accepted' ? 'Assign an officer or schedule the next visit.' : page === 'dispositions' ? 'Review field findings and record the final decision.' : 'Open a report to see its status and next steps.' }}</p>
        <div class="filters">
          <input
            v-model="search"
            aria-label="Search reports"
            placeholder="Search reports"
          /><select aria-label="Filter by status" v-model="filter">
            <option value="">All statuses</option>
            <option
              v-for="s in [
                'SUBMITTED',
                'UNDER_REVIEW',
                'ACCEPTED',
                'NEEDS_CORRECTION',
                'ASSIGNED',
                'IN_PROGRESS',
                'PENDING_DISPOSITION',
                'CLOSED',
                'NOT_ACCEPTED',
              ]"
              :value="s"
            >
              {{ label(s) }}
            </option>
          </select>
        </div>
        <IncidentList :items="rows" @open="open" />
      </section>
    </main>
  </div>
</template>
