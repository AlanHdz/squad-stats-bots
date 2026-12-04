<script setup lang="ts">
import { computed } from 'vue';
import { CATEGORIES } from '../lib/format';
import { categoryCounts, patches, store } from '../lib/store';

const chips = computed(() =>
  CATEGORIES.filter((c) => c.id === 'all' || categoryCounts.value.has(c.id)).map((c) => ({
    ...c,
    count: c.id === 'all' ? store.matches.length : (categoryCounts.value.get(c.id) ?? 0),
  })),
);
</script>

<template>
  <div class="mode-chips">
    <div class="chips">
      <button
        v-for="c in chips"
        :key="c.id"
        class="chip"
        :class="{ active: store.filters.category === c.id, mayhem: c.id === 'mayhem' }"
        @click="store.filters.category = c.id"
      >
        {{ c.label }}
        <span class="count">{{ c.count }}</span>
      </button>
    </div>
    <select v-model="store.filters.patch" class="select patch">
      <option value="all">Todos los parches</option>
      <option v-for="p in patches" :key="p" :value="p">Parche {{ p }}</option>
    </select>
  </div>
</template>

<style scoped>
.mode-chips {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 18px;
}

.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  flex: 1;
}

.chip {
  height: 30px;
  padding: 0 6px 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgb(16 23 61 / 60%);
  color: var(--muted);
  cursor: pointer;
  font-weight: 600;
  font-size: 12px;
}

.chip:hover {
  color: var(--text);
  border-color: var(--border-2);
}

.chip .count {
  min-width: 22px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: var(--card-2);
  font-size: 10px;
}

.chip.active {
  color: var(--text);
  border-color: var(--cyan);
  background: rgb(51 214 242 / 12%);
  box-shadow: 0 0 12px rgb(51 214 242 / 15%);
}

.chip.active .count {
  background: var(--cyan);
  color: var(--bg);
}

.chip.mayhem.active {
  border-color: var(--purple);
  background: rgb(155 107 255 / 15%);
  box-shadow: 0 0 12px rgb(155 107 255 / 20%);
}

.chip.mayhem.active .count {
  background: var(--purple);
  color: #fff;
}

.patch {
  flex: none;
}
</style>
