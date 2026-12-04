<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { assetUrl } from '../lib/api';

const props = withDefaults(
  defineProps<{
    path?: string | null;
    size?: number;
    title?: string;
    round?: boolean;
    extraClass?: string;
  }>(),
  { size: 24, round: false },
);

const failed = ref(false);
watch(
  () => props.path,
  () => (failed.value = false),
);

const src = computed(() => (failed.value ? undefined : assetUrl(props.path)));
</script>

<template>
  <span
    class="game-icon"
    :class="[{ round }, extraClass]"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :title="title"
  >
    <img v-if="src" :src="src" :alt="title ?? ''" loading="lazy" decoding="async" @error="failed = true" />
  </span>
</template>

<style scoped>
.game-icon {
  display: inline-block;
  flex: none;
  border-radius: 5px;
  overflow: hidden;
  background: var(--card-2);
  border: 1px solid var(--border);
}

.game-icon.round {
  border-radius: 50%;
}

.game-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
