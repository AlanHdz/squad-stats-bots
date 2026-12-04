<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';

withDefaults(defineProps<{ width?: number }>(), { width: 760 });
const emit = defineEmits<{ close: [] }>();

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') emit('close');
}

onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <aside class="drawer" :style="{ width: `${width}px` }">
      <button class="close" title="Cerrar (Esc)" @click="emit('close')">✕</button>
      <slot />
    </aside>
  </div>
</template>

<style scoped>
.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgb(4 6 20 / 60%);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: flex-end;
  animation: fade 0.15s ease-out;
}

.drawer {
  height: 100%;
  max-width: 92vw;
  overflow-y: auto;
  background: linear-gradient(180deg, var(--panel), var(--bg));
  border-left: 1px solid var(--border-2);
  box-shadow: -20px 0 60px rgb(0 0 0 / 45%);
  padding: 24px 26px 30px;
  position: relative;
  animation: slide 0.2s ease-out;
}

.close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--muted);
  cursor: pointer;
}

.close:hover {
  color: var(--text);
}

@keyframes fade {
  from {
    opacity: 0;
  }
}

@keyframes slide {
  from {
    transform: translateX(40px);
    opacity: 0;
  }
}
</style>
