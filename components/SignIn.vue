<script setup>
const emit = defineEmits(['sign-in'])
const store = useForestStore()
const email = ref('')
const password = ref('')
const show = ref(false)
const error = ref('')

function signIn() {
  error.value = ''
  const account = store.users.find(
    user => user.email?.toLowerCase() === email.value.trim().toLowerCase()
  )
  if (!account || password.value !== 'ForestShieldDemo1!') {
    error.value = 'The email or password is incorrect.'
    return
  }
  try {
    emit('sign-in', account.id)
  } catch {
    error.value = 'This browser could not save the demo session.'
  }
}
</script>

<template>
  <main class="entry">
    <section class="entry-intro">
      <p class="entry-kicker">Community-led forest protection</p>
      <h1>Protect the<br> forests.<br> Report what<br> matters.</h1>
      <p class="entry-description">A central place to report forest concerns, coordinate field investigations and follow the progress of community reports.</p>
      <p class="intake-safety">For non-emergency concerns only. For active fires or immediate danger, contact emergency services.</p>
    </section>
    <form class="entry-card" @submit.prevent="signIn">
      <p class="entry-kicker">Account access</p>
      <h2>Sign in to ForestShield</h2>
      <p>Enter your email and password to continue.</p>
      <label>Email address
        <input v-model="email" type="email" autocomplete="username" placeholder="you@example.com" required>
      </label>
      <label for="entry-password">Password</label>
      <div class="entry-password">
        <input id="entry-password" v-model="password" :type="show ? 'text' : 'password'" autocomplete="current-password" placeholder="Enter your password" required>
        <button type="button" class="link" @click="show = !show">{{ show ? 'Hide' : 'Show' }}</button>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" class="entry-submit">Sign in <span aria-hidden="true">→</span></button>
      <details>
        <summary>Demo account details</summary>
        <p>Local prototype. Use fictional reports only.</p>
        <ul>
          <li>Reporter · reporter@demo.local</li>
          <li>Coordinator · admin@demo.local</li>
          <li>Field officer · field@demo.local</li>
          <li>Administrator · accounts@demo.local</li>
        </ul>
        <p>Demo password for each account <code>ForestShieldDemo1!</code></p>
      </details>
    </form>
  </main>
</template>

<style scoped>
.entry{min-height:100vh;margin:auto;max-width:1220px;padding:64px 24px;display:grid;grid-template-columns:1.25fr 1fr;gap:clamp(24px,6vw,92px);align-items:center}
.entry-kicker{font-size:.75rem;text-transform:uppercase;letter-spacing:.16em;color:#526559}
.entry h1{font-size:clamp(3rem,5.7vw,5.5rem);line-height:1.04;margin:20px 0 26px}
.entry-description{font-size:1.16rem}
.entry-card{background:#fffefa;border:1px solid #d1d5c9;border-radius:8px;padding:clamp(20px,3vw,34px);min-width:0}
.entry-card h2{font-size:1.8rem}
.entry-card label{margin-bottom:5px}
.entry-password{display:flex;gap:6px;align-items:center}
.entry-password button{margin:0}
.entry-submit{width:100%;justify-content:space-between;margin:18px 0 0}
.entry-card details{font-size:.84rem;overflow-wrap:anywhere}
.entry-card ul{padding-left:20px}
@media(max-width:767px){.entry{grid-template-columns:minmax(0,1fr);padding-block:24px}.entry h1{font-size:clamp(2.1rem,8vw,3rem)}.entry h1 br{display:none}}
</style>
