<script setup lang="ts">
import { computed, ref } from 'vue';
import { api } from '../lib/api';
import { phaseLabel, timeAgo } from '../lib/format';
import { store } from '../lib/store';

const status = computed(() => store.status);
const customUrl = ref(store.server.customUrl);
const saving = ref(false);
const message = ref<{ ok: boolean; text: string } | null>(null);
const copied = ref(false);

const connection = computed(() => {
  if (!store.server.hasAppKey || !store.server.url) {
    return { ok: false, text: 'Esta versión no trae servidor configurado: tus partidas solo se guardan en esta PC.' };
  }
  if (status.value?.problem) return { ok: false, text: status.value.problem };
  if (status.value?.lastSyncError) return { ok: false, text: `Último error: ${status.value.lastSyncError}` };
  return { ok: true, text: 'Conectado. Tus partidas se suben solas al terminar cada juego.' };
});

async function saveUrl(url: string) {
  saving.value = true;
  message.value = null;
  try {
    store.server = await api.setServerUrl(url);
    customUrl.value = store.server.customUrl;
    message.value = { ok: true, text: url ? 'Servidor personalizado guardado.' : 'Volviste al servidor de Squad Stats.' };
  } catch (err) {
    message.value = { ok: false, text: String(err) };
  } finally {
    saving.value = false;
  }
}

async function copyInstallId() {
  await navigator.clipboard.writeText(store.server.installId);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1500);
}

async function toggleAutostart(event: Event) {
  const input = event.target as HTMLInputElement;
  try {
    store.autostart = await api.setAutostart(input.checked);
  } catch (err) {
    input.checked = !input.checked;
    message.value = { ok: false, text: `No pude cambiar el inicio automático: ${err}` };
  }
}
</script>

<template>
  <div class="settings">
    <h2>Ajustes</h2>

    <section class="card block">
      <h3>Estado</h3>
      <dl>
        <dt>Cliente de LoL</dt>
        <dd>{{ status?.client === 'connected' ? (status.summoner ?? 'Esperando inicio de sesión') : 'Cerrado' }}</dd>
        <dt>Fase</dt>
        <dd>{{ status?.client === 'connected' ? phaseLabel(status.phase) : '—' }}</dd>
        <dt>Última sincronización</dt>
        <dd>
          <template v-if="status?.lastSyncAt">
            {{ timeAgo(status.lastSyncAt) }}
            <span class="muted">· {{ status.lastSyncCached }} nuevas · {{ status.lastSyncUploaded }} subidas</span>
          </template>
          <template v-else>—</template>
        </dd>
        <dt>Partidas guardadas en esta PC</dt>
        <dd>{{ status?.cachedTotal ?? 0 }}</dd>
        <dt>Partidas subidas al servidor</dt>
        <dd>{{ status?.uploadedTotal ?? 0 }}</dd>
      </dl>
    </section>

    <section class="card block">
      <h3>Servidor</h3>
      <p :class="connection.ok ? 'ok' : 'problem'">{{ connection.text }}</p>
      <p class="muted small">
        No tienes que configurar nada: Squad Stats reconoce tu cuenta con la que registraste en Discord con
        <code>/registrar</code>.
      </p>

      <details class="advanced">
        <summary>Avanzado</summary>
        <dl>
          <dt>Servidor</dt>
          <dd class="mono">{{ store.server.url || 'Sin configurar' }}</dd>
          <dt>ID de esta instalación</dt>
          <dd class="mono">
            {{ store.server.installId }}
            <button class="btn small" type="button" @click="copyInstallId">{{ copied ? 'Copiado' : 'Copiar' }}</button>
          </dd>
        </dl>
        <form class="row" @submit.prevent="saveUrl(customUrl)">
          <input
            v-model="customUrl"
            class="input"
            type="url"
            :placeholder="store.server.builtInUrl || 'http://localhost:3000'"
            autocomplete="off"
          />
          <button class="btn" type="submit" :disabled="saving">Usar este servidor</button>
          <button v-if="store.server.customUrl" class="btn" type="button" :disabled="saving" @click="saveUrl('')">
            Restablecer
          </button>
        </form>
        <p class="faint small">Solo para pruebas: apunta la app a otro servidor (por ejemplo, tu servidor local).</p>
      </details>
      <p v-if="message" :class="message.ok ? 'ok' : 'problem'">{{ message.text }}</p>
    </section>

    <section class="card block">
      <h3>Sistema</h3>
      <label class="check">
        <input type="checkbox" :checked="store.autostart" @change="toggleAutostart" />
        Iniciar al prender la computadora
      </label>
      <p class="muted small">
        Puedes cerrar esta ventana: Squad Stats sigue en la bandeja y guarda tus partidas cuando abres LoL.
      </p>
      <p class="faint small">Versión {{ store.version }} · Datos en {{ store.dataDir }}</p>
    </section>
  </div>
</template>

<style scoped>
.settings {
  max-width: 680px;
}

h2 {
  margin: 4px 0 14px;
  font-size: 22px;
}

h3 {
  margin: 0 0 12px;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--gold-2);
}

.block {
  padding: 16px 18px;
  margin-bottom: 14px;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 8px 16px;
  margin: 0;
}

dt {
  color: var(--muted);
}

dd {
  margin: 0;
  text-align: right;
}

.mono {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 12px;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  user-select: text;
}

.advanced {
  margin-top: 14px;
  border-top: 1px solid var(--border);
  padding-top: 12px;
}

.advanced summary {
  cursor: pointer;
  color: var(--muted);
  margin-bottom: 12px;
}

.row {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}

.row .input {
  flex: 1;
}

.check {
  display: flex;
  align-items: center;
  gap: 8px;
}

code {
  color: var(--cyan);
}

.problem,
.ok {
  margin: 0 0 10px;
  padding: 8px 10px;
  border-radius: 8px;
}

.problem {
  background: rgb(255 95 122 / 12%);
  color: var(--red);
}

.ok {
  background: rgb(62 229 155 / 12%);
  color: var(--green);
}

.small {
  font-size: 12px;
}
</style>
