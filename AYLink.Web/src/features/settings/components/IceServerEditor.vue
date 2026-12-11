<template>
  <div class="webrtc-servers-container">
    <div class="webrtc-servers-header" :class="{ expanded }" @click="emit('update:expanded', !expanded)">
      <span class="webrtc-servers-header__title">{{ t('Settings.IceServersList', 'ICE 服务器列表') }}</span>
      <svg class="webrtc-servers-header__chevron" :class="{ expanded }" viewBox="0 0 24 24" width="20" height="20">
        <path fill="currentColor" d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/>
      </svg>
    </div>

    <div class="webrtc-servers-grid-wrapper" :class="{ expanded }">
      <div class="webrtc-servers-list">
        <div v-for="(server, index) in servers" :key="server.id" class="webrtc-server-card">
          <div class="webrtc-server-card__header">
            <span class="webrtc-server-card__title">
              {{ server.type === 'stun' ? 'STUN' : 'TURN' }} {{ t('Settings.IceServer', '服务器') }} {{ index + 1 }}
            </span>
            <button
              v-if="servers.length > 1"
              type="button"
              class="webrtc-server-card__remove-btn"
              @click.stop="emit('remove', index)"
            >
              {{ t('Settings.Remove', '删除') }}
            </button>
          </div>

          <div class="webrtc-server-card__body">
            <label class="webrtc-field">
              <span class="webrtc-field__label">{{ t('Settings.IceServerUrls', '服务器地址') }}</span>
              <textarea
                :value="server.urlsText"
                @input="updateServer(index, 'urlsText', $event)"
                class="ui-control ui-textarea"
                rows="2"
                :placeholder="server.type === 'stun' ? 'stun:stun.l.google.com:19302' : 'turn:your.turn.server:3478'"
              ></textarea>
            </label>

            <div v-if="server.type === 'turn'" class="webrtc-server-grid">
              <label class="webrtc-field">
                <span class="webrtc-field__label">{{ t('Settings.IceServerUsername', '用户名') }}</span>
                <input
                  :value="server.username"
                @input="updateServer(index, 'username', $event)"
                  type="text"
                  class="ui-control ui-input"
                  :placeholder="t('Settings.IceServerUsernamePlaceholder', 'TURN 用户名，可留空')"
                />
              </label>

              <label class="webrtc-field">
                <span class="webrtc-field__label">{{ t('Settings.IceServerCredential', '密码') }}</span>
                <input
                  :value="server.credential"
                @input="updateServer(index, 'credential', $event)"
                  type="text"
                  class="ui-control ui-input"
                  :placeholder="t('Settings.IceServerCredentialPlaceholder', 'TURN 密码，可留空')"
                />
              </label>
            </div>
          </div>
        </div>

        <div class="webrtc-list-actions">
          <button type="button" class="ui-control ui-button-add" @click="emit('add', 'stun')">
            + {{ t('Settings.AddStunServer', '添加 STUN') }}
          </button>
          <button type="button" class="ui-control ui-button-add" @click="emit('add', 'turn')">
            + {{ t('Settings.AddTurnServer', '添加 TURN') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from '../../../composables/useI18n';
import type { WebRtcServerForm } from '../webRtcSettingsForm';

defineProps<{
  servers: WebRtcServerForm[];
  expanded: boolean;
}>();
const emit = defineEmits<{
  'update:expanded': [value: boolean];
  add: [type: 'stun' | 'turn'];
  remove: [index: number];
  update: [index: number, field: 'urlsText' | 'username' | 'credential', value: string];
}>();
const { t } = useI18n();

function updateServer(index: number, field: 'urlsText' | 'username' | 'credential', event: Event) {
  emit('update', index, field, (event.target as HTMLInputElement | HTMLTextAreaElement).value);
}
</script>

<style scoped>
.webrtc-servers-container {
  margin-top: 12px;
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.02));
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  border-radius: 8px;
  overflow: hidden;
}

.webrtc-servers-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  cursor: pointer;
  user-select: none;
  background: var(--fluent-control-fill-secondary, rgba(255, 255, 255, 0.04));
  box-shadow: inset 0 -1px 0 transparent;
  transition: background 0.2s ease, box-shadow 0.2s ease, padding 0.24s ease;
}

.webrtc-servers-header.expanded {
  padding: 12px 16px;
  box-shadow: inset 0 -1px 0 var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
}

.webrtc-servers-header:hover {
  background: var(--fluent-control-fill-tertiary, rgba(255, 255, 255, 0.06));
}

.webrtc-servers-header__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  display: flex;
  align-items: center;
}

.webrtc-servers-header__chevron {
  color: var(--fluent-text-secondary);
  transition: transform 0.3s ease;
  display: block;
}

.webrtc-servers-header__chevron.expanded {
  transform: rotate(180deg);
}

.webrtc-servers-grid-wrapper {
  display: grid;
  grid-template-rows: 0fr;
  overflow: hidden;
  transition: grid-template-rows 0.3s ease;
}

.webrtc-servers-grid-wrapper.expanded {
  grid-template-rows: 1fr;
}

.webrtc-servers-list {
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 0 16px;
  transition: padding 0.3s ease;
}

.webrtc-servers-grid-wrapper.expanded .webrtc-servers-list {
  padding: 16px;
}

.webrtc-server-card {
  border-radius: 8px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-bg-solid);
}

.webrtc-server-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  border-bottom: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
}

.webrtc-server-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.webrtc-server-card__remove-btn {
  background: transparent;
  border: none;
  color: var(--fluent-danger-text);
  font-size: 13px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background-color 0.2s ease;
}

.webrtc-server-card__remove-btn:hover {
  background: var(--fluent-danger-fill);
}

.webrtc-server-card__body {
  padding: 14px;
}

.webrtc-server-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
  margin-top: 12px;
}

.webrtc-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.webrtc-field__label {
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.webrtc-list-actions {
  display: flex;
  gap: 12px;
  margin-top: 4px;
}
</style>
