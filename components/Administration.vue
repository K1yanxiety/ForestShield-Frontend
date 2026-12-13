<script setup>
const store = useForestStore();
const email = ref("");
const name = ref(""),
  role = ref("FIELD_PERSONNEL"),
  message = ref("");
const area = reactive({ ...store.area });
function save(account) {
  try {
    if (account) {
      if (!name.value.trim()) throw Error("Enter a display name.");
      store.provision(name.value.trim(), role.value, email.value);
      email.value = "";
      name.value = "";
    } else store.configure({ ...area });
    message.value = account
      ? "Account created. Sign out to use it."
      : "Coverage saved for future reports.";
  } catch (e) {
    message.value = e.message;
  }
}
</script>
<template>
  <h1>Accounts and coverage</h1>
  <p role="status">{{ message }}</p>
  <form class="panel" @submit.prevent="save(true)">
    <h2>Create a demo account</h2>
    <label>Email address<input required type="email" v-model="email" /></label>
    <label>Display name<input required v-model="name" /></label>
    <label
      >Role<select v-model="role">
        <option value="FIELD_PERSONNEL">Field officer</option>
        <option value="COORDINATOR">Coordinator</option>
        <option value="REPORTER">Reporter</option>
      </select></label
    >
    <button>Create account</button>
  </form>
  <form class="panel" @submit.prevent="save(false)">
    <h2>Office service area</h2>
    <p>Set the center and radius used to screen new reports.</p>
    <label
      >City or municipality<input required v-model.trim="area.name"
    /></label>
    <label
      >Center latitude<input
        type="number"
        required
        min="-90"
        max="90"
        step="any"
        v-model.number="area.latitude"
    /></label>
    <label
      >Center longitude<input
        type="number"
        required
        min="-180"
        max="180"
        step="any"
        v-model.number="area.longitude"
    /></label>
    <label
      >Radius in kilometers<input
        type="number"
        required
        min="1"
        step="any"
        v-model.number="area.radius"
    /></label>
    <button>Save coverage</button>
  </form>
</template>
