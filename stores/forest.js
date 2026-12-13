import { screen } from "../services/screen.js";
import { defineStore } from "pinia";
import { accounts, seed, mockApi } from "../services/mock.js";
import {
  taskStatus,
  taskTransitions,
  coordinatorPending,
} from "../services/assignment.js";
import { validateVisit } from "../services/inspection.js";
const event = (status, reason = "", actor = "SYSTEM") => ({
  status,
  reason,
  actor,
  date: new Date().toISOString(),
});
export const useForestStore = defineStore("forest", {
  state: () => ({
    area: null,
    available: true,
    users: accounts.map((u) => ({ ...u, office: 1 })),
    incidents: structuredClone(seed).map((i) => ({ ...i, office: 1 })),
    user: null,
  }),
  getters: {
    visible: (s) =>
      s.incidents.filter(
        (i) =>
          (s.user?.role === "COORDINATOR" && s.user.office === i.office) ||
          (s.user?.role === "REPORTER" && i.reporter_id === s.user.id) ||
          (s.user?.role === "FIELD_PERSONNEL" &&
            (i.assignee === s.user.id || i.intake_by === s.user.id)),
      ),
  },
  actions: {
    init(config) {
      const d = mockApi.load();
      this.available = String(config.screeningAvailable) !== "false";
      this.area = d?.area || {
        name: config.pilotArea,
        latitude: Number(config.pilotLatitude),
        longitude: Number(config.pilotLongitude),
        radius: 15,
      };
      if (d) {
        this.users = d.users;
        this.incidents = d.incidents;
        this.user = this.users.find((u) => u.id === d.userId) || null;
      }
    },
    provision(full_name, role, email) {
      if (
        this.user?.role !== "ADMIN" ||
        !["REPORTER", "FIELD_PERSONNEL", "COORDINATOR"].includes(role)
      )
        throw Error("Invalid account");
      email = email.trim().toLowerCase();
      if (!email || this.users.some(user => user.email === email)) throw Error("Enter a unique email address.");
      this.users.push({
        email,
        id: crypto.randomUUID(),
        full_name,
        role,
        office: this.user.office,
      });
      try {
        this.save();
      } catch (e) {
        this.users.pop();
        throw e;
      }
    },
    configure(area) {
      if (this.user?.role !== "ADMIN" || !area.name.trim())
        throw Error("Enter a service area.");
      const old = this.area;
      this.area = area;
      try {
        this.save();
      } catch (e) {
        this.area = old;
        throw e;
      }
    },
    save() {
      mockApi.save({
        area: this.area,
        users: this.users,
        incidents: this.incidents,
        userId: this.user?.id,
      });
    },
    login(id) {
      this.user = this.users.find((u) => u.id === id) || null;
      this.save();
    },
    logout() {
      this.user = null;
      this.save();
    },

    commit(i, patch, events = []) {
      const old = { ...i };
      Object.assign(i, patch, { history: [...i.history, ...events] });
      try {
        this.save();
      } catch (e) {
        Object.assign(i, old);
        throw Error("Demo storage is full or unavailable. Try smaller photos.");
      }
    },
    transition(i, status, reason = "") {
      const role = this.user?.role;
      const allowed =
        this.user?.office === i.office &&
        role === "COORDINATOR" &&
        i.status === "UNDER_REVIEW" &&
        ["ACCEPTED", "NEEDS_CORRECTION", "NOT_ACCEPTED"].includes(status);
      if (!allowed) throw Error("This status transition is not permitted.");
      if (
        ["NOT_ACCEPTED", "NEEDS_CORRECTION"].includes(status) &&
        !reason.trim()
      )
        throw Error("A reason is required.");
      this.commit(i, { status }, [event(status, reason, this.user.id)]);
    },
    submit(form, photos, editing, source) {
      const role = this.user?.role;
      const intakeSource =
        role === "FIELD_PERSONNEL"
          ? "PATROL"
          : role === "COORDINATOR"
            ? source
            : "COMMUNITY";
      if (
        !["REPORTER", "FIELD_PERSONNEL", "COORDINATOR"].includes(role) ||
        (role === "COORDINATOR" && !["PHONE", "WALK_IN"].includes(source))
      )
        throw Error("Choose a valid intake source.");
      if (
        !form.confirmed ||
        !form.description.trim() ||
        !form.category ||
        !form.answer.trim()
      )
        throw Error("Complete the observation and confirm the pin.");
      const { status, reason } = screen(
        form,
        photos,
        this.area,
        this.incidents.filter(
          (i) => i.office === this.user.office && i.id !== editing,
        ),
        this.available,
      );
      const events = [
        event(
          "SUBMITTED",
          editing ? "Corrected report submitted" : "Report received",
          this.user.id,
        ),
        event(status, reason),
      ];
      if (editing) {
        const i = this.incidents.find(
          (x) =>
            x.id === editing &&
            (x.reporter_id === this.user.id || x.intake_by === this.user.id) &&
            x.office === this.user.office &&
            x.status === "NEEDS_CORRECTION",
        );
        if (!i) throw Error("This report cannot be corrected.");
        this.commit(
          i,
          { ...form, photos, office: this.user.office, status },
          events,
        );
        return i;
      }
      const i = {
        ...form,
        id: crypto.randomUUID(),
        reference_no:
          "FS-DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
        reporter_id: role === "REPORTER" ? this.user.id : null,
        intake_source: intakeSource,
        intake_by: this.user.id,
        photos,
        office: this.user.office,
        status,
        history: events,
        updates: [],
      };
      this.incidents.unshift(i);
      try {
        this.save();
      } catch {
        this.incidents.shift();
        throw Error("Demo storage is full or unavailable. Try smaller photos.");
      }
      return i;
    },
    assign(i, id, instructions, scheduled_at = "", due_at = "") {
      if (
        this.user?.role !== "COORDINATOR" ||
        this.user.office !== i.office ||
        i.status !== "ACCEPTED" ||
        !this.users.some(
          (u) =>
            u.id === id &&
            u.office === i.office &&
            u.role === "FIELD_PERSONNEL",
        )
      )
        throw Error("Choose a field officer in your office.");
      if (
        !scheduled_at ||
        !due_at ||
        !Number.isFinite(Date.parse(scheduled_at)) ||
        !Number.isFinite(Date.parse(due_at)) ||
        Date.parse(due_at) < Date.parse(scheduled_at)
      )
        throw Error("Choose a schedule and a deadline at or after it.");
      const now = new Date().toISOString();
      this.commit(
        i,
        {
          assignee: id,
          instructions,
          status: "ASSIGNED",
          task_status: "PENDING",
          scheduled_at,
          due_at,
          task_history: [
            {
              status: "PENDING",
              date: now,
              actor: this.user.id,
              reason: "Assignment issued",
            },
          ],
        },
        [event("ASSIGNED", instructions, this.user.id)],
      );
    },
    taskChange(i, next, reason = "") {
      if (
        this.user?.role !== "FIELD_PERSONNEL" ||
        i.assignee !== this.user.id ||
        !["ASSIGNED", "IN_PROGRESS"].includes(i.status) ||
        !taskTransitions[taskStatus(i)]?.includes(next)
      )
        throw Error("Assignment transition not permitted.");
      if (next === "ONGOING" && (coordinatorPending(i) || i.follow_up_pending))
        throw Error("Awaiting coordinator disposition.");
      if (next === "ON_HOLD" && !reason.trim())
        throw Error("Provide a reason for the hold.");
      const date = new Date().toISOString(),
        patch = {
          task_status: next,
          task_history: [
            ...(i.task_history || []),
            { status: next, date, actor: this.user.id, reason },
          ],
        };
      const events = [];
      if (next === "ONGOING" && i.status === "ASSIGNED") {
        patch.status = "IN_PROGRESS";
        events.push(event("IN_PROGRESS", "Field work started", this.user.id));
      }
      this.commit(i, patch, events);
    },
    recordVisit(i, v) {
      if (
        this.user?.role !== "FIELD_PERSONNEL" ||
        i.assignee !== this.user.id ||
        i.status !== "IN_PROGRESS" ||
        taskStatus(i) !== "ONGOING"
      )
        throw Error(
          "Only the assigned field officer can record an active visit.",
        );
      validateVisit(v, i.category);
      const visit = {
        ...JSON.parse(JSON.stringify(v)),
        id: crypto.randomUUID(),
        author_id: this.user.id,
        author_name: this.user.full_name,
        recorded_at: new Date().toISOString(),
      };
      const status =
        v.outcome === "FOLLOW_UP" ? "IN_PROGRESS" : "PENDING_DISPOSITION";
      const next = "ON_HOLD";
      this.commit(
        i,
        {
          visits: [...(i.visits || []), visit],
          status,
          task_status: next,
          task_history: [
            ...(i.task_history || []),
            {
              status: next,
              date: visit.recorded_at,
              actor: this.user.id,
              reason:
                v.outcome === "FOLLOW_UP"
                  ? `Follow-up needed: ${v.summary}`
                  : v.outcome === "REFERRAL_REQUESTED"
                    ? `Awaiting referral decision: ${v.referral_to}`
                    : v.outcome === "NOT_OBSERVED"
                      ? `Awaiting coordinator review: ${v.summary}`
                      : v.summary,
            },
          ],
          ...(v.outcome === "FOLLOW_UP"
            ? { follow_up_pending: true, scheduled_at: null, due_at: null }
            : {}),
        },
        [event(status, v.summary, this.user.id)],
      );
    },
    scheduleFollowUp(incident, scheduledAt, dueAt) {
      if (
        this.user?.role !== "COORDINATOR" ||
        this.user.office !== incident.office ||
        !incident.follow_up_pending
      )
        throw Error("No follow-up is awaiting scheduling.");
      if (
        !(Date.parse(scheduledAt) > Date.now()) ||
        !(Date.parse(dueAt) >= Date.parse(scheduledAt))
      ) {
        throw Error(
          "Choose a future visit date and a deadline at or after it.",
        );
      }
      this.commit(
        incident,
        { follow_up_pending: false, scheduled_at: scheduledAt, due_at: dueAt },
        [event("IN_PROGRESS", "Follow-up scheduled", this.user.id)],
      );
    },
    disposition(incident, disposition, reason) {
      const allowed = [
        "RESOLVED",
        "REFERRED",
        "CLOSED_UNSUBSTANTIATED",
        "UNABLE_TO_LOCATE",
        "INSUFFICIENT_EVIDENCE",
      ];
      if (
        this.user?.role !== "COORDINATOR" ||
        this.user.office !== incident.office ||
        incident.status !== "PENDING_DISPOSITION" ||
        !allowed.includes(disposition) ||
        !reason.trim()
      ) {
        throw Error("Choose a disposition and enter the decision reason.");
      }
      this.commit(
        incident,
        {
          status: "CLOSED",
          disposition,
          task_status: "COMPLETED",
          task_history: [
            ...(incident.task_history || []),
            {
              status: "COMPLETED",
              date: new Date().toISOString(),
              actor: this.user.id,
              reason,
            },
          ],
        },
        [event("CLOSED", reason, this.user.id)],
      );
    },
    update(i, notes) {
      if (
        this.user?.role !== "FIELD_PERSONNEL" ||
        i.assignee !== this.user.id ||
        i.status !== "IN_PROGRESS"
      )
        return;
      this.commit(i, {
        updates: [...i.updates, { notes, date: new Date().toISOString() }],
      });
    },
  },
});
