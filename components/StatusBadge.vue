<script setup>
import { label } from "~/services/mock";
defineProps({ status: String });
</script>
<template>
  <span class="badge" :class="status?.toLowerCase()">{{ label(status) }}</span>
</template>
