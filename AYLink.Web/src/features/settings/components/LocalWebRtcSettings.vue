<template>
  <SettingSection v-if="currentUser" :title="t('Settings.LocalWebRtcNetwork', '本地 WebRTC 网络偏好')">
    <SettingItem
      :title="t('Settings.PreferWebRtcFileTransfer', '文件上传下载优先使用 WebRTC')"
      :description="t('Settings.PreferWebRtcFileTransferDescription', '仅对当前浏览器和当前账号生效，包含 APK 传输。关闭后直接使用 HTTP；开启后仅在 WebRTC 建连失败时回退')"
    >
      <ToggleSwitch :model-value="preferWebRtcFileTransfer" @update:model-value="setPreferWebRtcFileTransfer" :aria-label="t('Settings.PreferWebRtcFileTransfer', '文件上传下载优先使用 WebRTC')" />
    </SettingItem>

    <SettingItem
      :title="t('Settings.UseLocalWebRtcOverride', '使用本地 WebRTC 覆盖')"
      :description="t('Settings.UseLocalWebRtcOverrideDescription', '仅对当前浏览器和当前账号生效，投屏时优先于全局默认配置')"
    >
      <ToggleSwitch v-model="useLocalWebRtcOverride" />
    </SettingItem>

    <template v-if="useLocalWebRtcOverride">
      <SettingItem
        :title="t('Settings.IceTransportPolicy', 'ICE 传输策略')"
        :description="t('Settings.LocalIceTransportPolicyDescription', '当前浏览器投屏时使用的本地优先策略')"
      >
        <select class="ui-control ui-select" v-model="localWebrtcTransportPolicy">
          <option value="all">{{ t('Settings.IceTransportAll', '全部候选 (all)') }}</option>
          <option value="relay">{{ t('Settings.IceTransportRelay', '仅 TURN 中继 (relay)') }}</option>
        </select>
      </SettingItem>

      <IceServerEditor
        :servers="localWebrtcServers"
        v-model:expanded="isLocalWebRtcServersListExpanded"
        @add="addLocalWebRtcServer"
        @remove="removeLocalWebRtcServer"
        @update="(index, field, value) => localWebrtcServers[index]![field] = value"
      />

      <SettingItem
        :title="t('Settings.RestoreDefaults', '恢复默认设置')"
        :description="t('Settings.LocalWebRtcRestoreDescription', '将当前浏览器的本地 WebRTC 偏好恢复为默认值')"
      >
        <button type="button" class="ui-control ui-button-text" @click="resetLocalWebRtcSettings">
          {{ t('Settings.RestoreDefaults', '恢复默认设置') }}
        </button>
      </SettingItem>
    </template>
  </SettingSection>
</template>

<script setup lang="ts">
import IceServerEditor from './IceServerEditor.vue';
import { onMounted, ref, watch } from 'vue';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { useAuth } from '../../../services/auth';
import {
  clearLocalWebRtcOverrideConfig,
  loadLocalWebRtcOverrideConfig,
  loadLocalWebRtcOverrideEnabled,
  loadLocalWebRtcFileTransferPreferred,
  saveLocalWebRtcOverrideConfig,
  setLocalWebRtcOverrideEnabled,
  setLocalWebRtcFileTransferPreferred,
  type WebRtcNetworkSettingsPayload
} from '../../../services/webrtcSettings';
import ToggleSwitch from '../../../components/ToggleSwitch.vue';
import {
  type WebRtcServerForm,
  createWebRtcServerForms,
  normalizeWebRtcPayload,
  mergeServerDrafts
} from '../webRtcSettingsForm';

const { t } = useI18n();

const auth = useAuth();

const currentUser = auth.currentUser;

function getLocalWebRtcScope() {
  return String(currentUser.value?.Id ?? 'anonymous');
}

const { createWebRtcServerForm, createDefaultWebRtcServerForm } = createWebRtcServerForms();

const useLocalWebRtcOverride = ref(loadLocalWebRtcOverrideEnabled());

const preferWebRtcFileTransfer = ref(loadLocalWebRtcFileTransferPreferred(getLocalWebRtcScope()));

const localWebrtcTransportPolicy = ref<'all' | 'relay'>('all');

const localWebrtcServers = ref<WebRtcServerForm[]>([createDefaultWebRtcServerForm('stun')]);

const isLocalWebRtcServersListExpanded = ref(false);

let isLocalSettingInternally = false;

let localSkipSaveTimer: number | null = null;

let localSaveTimeout: number | null = null;

watch(
  [useLocalWebRtcOverride, localWebrtcTransportPolicy, localWebrtcServers],
  () => {
    if (isLocalSettingInternally) return;

    if (localSaveTimeout) window.clearTimeout(localSaveTimeout);
    localSaveTimeout = window.setTimeout(() => {
      saveLocalWebRtcSettings();
    }, 300);
  },
  { deep: true }
);

function setPreferWebRtcFileTransfer(value: boolean) {
  preferWebRtcFileTransfer.value = value;
  setLocalWebRtcFileTransferPreferred(preferWebRtcFileTransfer.value, getLocalWebRtcScope());
}

function applyLocalWebRtcSettings(payload?: WebRtcNetworkSettingsPayload | null) {
  const normalizedPayload = normalizeWebRtcPayload({
    ...payload,
    HostCandidateOverrideEnabled: false,
    HostCandidateOverrideIPs: [],
    HostCandidatePortMin: null,
    HostCandidatePortMax: null,
    SinglePortMuxEnabled: false,
    SinglePortMuxBindPort: null,
    SinglePortMuxPublishPort: null
  });
  isLocalSettingInternally = true;
  localWebrtcTransportPolicy.value = normalizedPayload.IceTransportPolicy === 'relay' ? 'relay' : 'all';
  const servers = normalizedPayload.IceServers?.map((server) => createWebRtcServerForm(server)) ?? [];
  localWebrtcServers.value = mergeServerDrafts(servers, localWebrtcServers.value);

  if (localSkipSaveTimer) window.clearTimeout(localSkipSaveTimer);
  localSkipSaveTimer = window.setTimeout(() => {
    isLocalSettingInternally = false;
  }, 100);
}

function buildLocalWebRtcSettingsPayload(): WebRtcNetworkSettingsPayload {
  const payload = normalizeWebRtcPayload({
    IceTransportPolicy: localWebrtcTransportPolicy.value,
    IceServers: localWebrtcServers.value
      .map((server) => ({
        Urls: server.urlsText
          .split(/\r?\n/)
          .map((url) => url.trim())
          .filter(Boolean),
        Username: server.username.trim() || null,
        Credential: server.credential || null
      }))
      .filter((server) => (server.Urls?.length ?? 0) > 0)
  });
  const { FallbackLocale: _fallbackLocale, ...localPayload } = payload;
  return localPayload;
}

function addLocalWebRtcServer(type: 'stun' | 'turn') {
  localWebrtcServers.value.push(createDefaultWebRtcServerForm(type));
  isLocalWebRtcServersListExpanded.value = true;
}

function removeLocalWebRtcServer(index: number) {
  localWebrtcServers.value.splice(index, 1);
}

function resetLocalWebRtcSettings() {
  preferWebRtcFileTransfer.value = true;
  setLocalWebRtcFileTransferPreferred(true, getLocalWebRtcScope());
  applyLocalWebRtcSettings({
    IceTransportPolicy: 'all',
    IceServers: [{ Urls: ['stun:stun.l.google.com:19302'] }],
    HostCandidateOverrideEnabled: false,
    HostCandidateOverrideIPs: [],
    HostCandidatePortMin: null,
    HostCandidatePortMax: null,
    SinglePortMuxEnabled: false,
    SinglePortMuxBindPort: null,
    SinglePortMuxPublishPort: null
  });
  saveLocalWebRtcSettings();
}

function saveLocalWebRtcSettings() {
  setLocalWebRtcOverrideEnabled(useLocalWebRtcOverride.value, getLocalWebRtcScope());
  if (!useLocalWebRtcOverride.value) {
    clearLocalWebRtcOverrideConfig(getLocalWebRtcScope());
    return;
  }

  saveLocalWebRtcOverrideConfig(buildLocalWebRtcSettingsPayload(), getLocalWebRtcScope());
}

function loadLocalWebRtcSettings() {
  preferWebRtcFileTransfer.value = loadLocalWebRtcFileTransferPreferred(getLocalWebRtcScope());
  useLocalWebRtcOverride.value = loadLocalWebRtcOverrideEnabled(getLocalWebRtcScope());
  applyLocalWebRtcSettings(loadLocalWebRtcOverrideConfig(getLocalWebRtcScope()));
}

onMounted(loadLocalWebRtcSettings);
</script>

