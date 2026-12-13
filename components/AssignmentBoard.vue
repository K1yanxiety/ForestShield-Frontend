<script setup>
import { taskStatuses, taskStatus, overdue } from "~/services/assignment";
import { label } from "~/services/mock";
const props = defineProps({ items: Array });
defineEmits(["open"]);
const store = useForestStore();
const person = ref(""),
  day = ref(""),
  late = ref(false);
const rows = computed(() =>
  props.items.filter(
    (i) =>
      (!person.value || i.assignee === person.value) &&
      (!day.value || i.scheduled_at?.slice(0, 10) === day.value) &&
      (!late.value || overdue(i)),
  ),
);
const fmt = (d) => (d ? new Date(d).toLocaleString() : "Not set");
</script>
<template>
  <h1>
    {{
      store.user.role === "COORDINATOR" ? "Operations board" : "My task board"
    }}
  </h1>
  <p>
    Track who is responsible, when work is scheduled and whether it has started.
  </p>
  <div class="filters">
    <label v-if="store.user.role === 'COORDINATOR'"
      >Field officer<select v-model="person">
        <option value="">All officers</option>
        <option
          v-for="u in store.users.filter(
            (u) =>
              u.role === 'FIELD_PERSONNEL' && u.office === store.user.office,
          )"
          :value="u.id"
        >
          {{ u.full_name }}
        </option>
      </select></label
    ><label>Scheduled date<input type="date" v-model="day" /></label
    ><label class="check"
      ><input type="checkbox" v-model="late" />Overdue only</label
    >
  </div>
  <p v-if="!rows.length">No assignments match this view.</p>
  <div class="task-board">
    <section
      v-for="status in taskStatuses.filter((s) =>
        rows.some((i) => taskStatus(i) === s),
      )"
      :key="status"
      class="task-lane"
    >
      <h3>
        {{ label(status) }}
        <span>{{ rows.filter((i) => taskStatus(i) === status).length }}</span>
      </h3>
      <p v-if="!rows.some((i) => taskStatus(i) === status)">
        <small>No assignments</small>
      </p>
      <article
        v-for="i in rows.filter((i) => taskStatus(i) === status)"
        :key="i.id"
        class="task-card"
      >
        <small>{{ i.reference_no }}</small>
        <h4>{{ i.title }}</h4>
        <p>
          {{
            store.users.find((u) => u.id === i.assignee)?.full_name ||
            "Field officer"
          }}
        </p>
        <small>{{ i.barangay }}, {{ i.municipality }}</small>
        <p>
          Scheduled: {{ fmt(i.scheduled_at) }}<br />Due: {{ fmt(i.due_at) }}
        </p>
        <strong v-if="overdue(i)" class="error">Overdue</strong>
        <p v-if="i.task_history?.at(-1)?.reason">
          {{ i.task_history.at(-1).reason }}
        </p>
        <button class="secondary" @click="$emit('open', i)">
          View assignment
        </button>
      </article>
    </section>
  </div>
  <small
    >Local demonstration only. Updates synchronize across demo roles on this
    device, not across users' devices.</small
  >
</template>
