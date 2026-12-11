<template>
  <SettingSection v-if="canViewRemoteSettings" :title="t('Settings.WebRtcNetwork', 'WebRTC 网络')">
    <SettingItem
      :title="t('Settings.DefaultFallbackLanguage', '默认回退语言')"
      :description="t('Settings.DefaultFallbackLanguageDescription', '当请求的语言资源不可用时，服务端返回这个默认语言')"
    >
      <select class="ui-control ui-select" v-model="webrtcFallbackLocale">
        <option v-for="language in languages" :key="language.locale" :value="language.locale">
          {{ language.name }}
        </option>
      </select>
    </SettingItem>

    <SettingItem
      :title="t('Settings.IceTransportPolicy', 'ICE 传输策略')"
      :description="t('Settings.IceTransportPolicyDescription', 'all 为直连优先，relay 为强制通过 TURN 中继')"
    >
      <select class="ui-control ui-select" v-model="webrtcTransportPolicy">
        <option value="all">{{ t('Settings.IceTransportAll', '全部候选 (all)') }}</option>
        <option value="relay">{{ t('Settings.IceTransportRelay', '仅 TURN 中继 (relay)') }}</option>
      </select>
    </SettingItem>

    <SettingItem
      :title="t('Settings.HostCandidateOverrideEnabled', '启用直连 Host Candidate 覆写')"
      :description="t('Settings.HostCandidateOverrideEnabledDescription', '为所有客户端发布指定的对外直连地址，适用于无 STUN/TURN 的传统部署')"
    >
      <ToggleSwitch v-model="webrtcHostCandidateOverrideEnabled" />
    </SettingItem>

    <template v-if="webrtcHostCandidateOverrideEnabled">
      <SettingItem
        :title="t('Settings.HostCandidateOverrideIPs', '直连地址列表')"
        :description="t('Settings.HostCandidateOverrideIPsDescription', '一行一个 IP 地址，投屏时将作为 host candidate 发布给对端')"
      >
        <textarea
          v-model="webrtcHostCandidateOverrideIPsText"
          class="ui-control ui-textarea"
          rows="3"
          :placeholder="t('Settings.HostCandidateOverrideIPsPlaceholder', '例如:\n10.0.0.5\nrtc.example.com')"
        ></textarea>
      </SettingItem>

      <SettingItem
        :title="t('Settings.SinglePortMuxEnabled', '启用单端口映射模式')"
        :description="t('Settings.SinglePortMuxEnabledDescription', '适用于 FRP 或端口映射场景，使用固定本地 UDP 端口并允许单独指定发布给 ICE 的端口')"
      >
        <ToggleSwitch v-model="webrtcSinglePortMuxEnabled" />
      </SettingItem>

      <SettingItem
        v-if="!webrtcSinglePortMuxEnabled"
        :title="t('Settings.HostCandidatePortRange', 'UDP 端口范围')"
        :description="t('Settings.HostCandidatePortRangeDescription', '留空则随机；同时填写起始和结束端口时，将限制 host candidate 使用该范围')"
      >
        <div class="webrtc-server-grid">
          <label class="webrtc-field">
            <span class="webrtc-field__label">{{ t('Settings.PortRangeMin', '起始端口') }}</span>
            <input
              v-model="webrtcHostCandidatePortMin"
              type="number"
              min="1"
              max="65535"
              class="ui-control ui-input"
              :placeholder="t('Settings.PortRangeMinPlaceholder', '留空则随机')"
            />
          </label>

          <label class="webrtc-field">
            <span class="webrtc-field__label">{{ t('Settings.PortRangeMax', '结束端口') }}</span>
            <input
              v-model="webrtcHostCandidatePortMax"
              type="number"
              min="1"
              max="65535"
              class="ui-control ui-input"
              :placeholder="t('Settings.PortRangeMaxPlaceholder', '留空则随机')"
            />
          </label>
        </div>
      </SettingItem>

      <template v-if="webrtcSinglePortMuxEnabled">
        <SettingItem
          :title="t('Settings.SinglePortMuxBindPort', '本地绑定端口')"
          :description="t('Settings.SinglePortMuxBindPortDescription', '服务端实际监听的固定 UDP 端口，FRP 内网侧应转发到这个端口')"
        >
          <input
            v-model="webrtcSinglePortMuxBindPort"
            type="number"
            min="1"
            max="65535"
            class="ui-control ui-input webrtc-single-port-input"
            :placeholder="t('Settings.SinglePortMuxBindPortPlaceholder', '例如 40000')"
          />
        </SettingItem>

        <SettingItem
          :title="t('Settings.SinglePortMuxPublishPort', '对外发布端口')"
          :description="t('Settings.SinglePortMuxPublishPortDescription', '留空则等于本地绑定端口；如经 FRP 映射，可填写外部访问端口')"
        >
          <input
            v-model="webrtcSinglePortMuxPublishPort"
            type="number"
            min="1"
            max="65535"
            class="ui-control ui-input webrtc-single-port-input"
            :placeholder="t('Settings.SinglePortMuxPublishPortPlaceholder', '留空则与绑定端口一致')"
          />
        </SettingItem>
      </template>
    </template>

    <IceServerEditor
      :servers="webrtcServers"
      v-model:expanded="isWebRtcServersListExpanded"
      @add="addWebRtcServer"
      @remove="removeWebRtcServer"
      @update="(index, field, value) => webrtcServers[index]![field] = value"
    />

    <SettingItem
      :title="t('Settings.RestoreDefaults', '恢复默认设置')"
      :description="t('Settings.GlobalWebRtcRestoreDescription', '将全局 WebRTC 默认配置恢复为系统默认值')"
    >
      <button type="button" class="ui-control ui-button-text" @click="resetWebRtcSettings">
        {{ t('Settings.RestoreDefaults', '恢复默认设置') }}
      </button>
    </SettingItem>

    <p v-if="webrtcStatusMessage" class="webrtc-status">{{ webrtcStatusMessage }}</p>
  </SettingSection>
</template>

<script setup lang="ts">
import IceServerEditor from './IceServerEditor.vue';
import { computed, onMounted, ref, watch } from 'vue';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { hasPermission } from '../../../services/auth';
import type { WebRtcNetworkSettingsPayload } from '../../../services/webrtcSettings';
import { apiFetch, readApiErrorMessage } from '../../../utils/api';
import ToggleSwitch from '../../../components/ToggleSwitch.vue';
import {
  type WebRtcServerForm,
  createWebRtcServerForms,
  normalizeWebRtcPayload,
  mergeServerDrafts,
  normalizeOptionalPort
} from '../webRtcSettingsForm';

const { t, languages } = useI18n();

const canViewRemoteSettings = computed(() => hasPermission('settings.view'));

const canManageRemoteSettings = computed(() => hasPermission('settings.manage'));

const { createWebRtcServerForm, createDefaultWebRtcServerForm } = createWebRtcServerForms();

const webrtcTransportPolicy = ref<'all' | 'relay'>('all');

const webrtcFallbackLocale = ref('zh-CN');

const webrtcServers = ref<WebRtcServerForm[]>([createDefaultWebRtcServerForm('stun')]);

const webrtcHostCandidateOverrideEnabled = ref(false);

const webrtcHostCandidateOverrideIPsText = ref('');

const webrtcHostCandidatePortMin = ref('');

const webrtcHostCandidatePortMax = ref('');

const webrtcSinglePortMuxEnabled = ref(false);

const webrtcSinglePortMuxBindPort = ref('');

const webrtcSinglePortMuxPublishPort = ref('');

const isWebRtcServersListExpanded = ref(false);

const webrtcSaving = ref(false);

const webrtcStatusMessage = ref('');

let isSettingInternally = false;

let skipSaveTimer: number | null = null;

let saveTimeout: number | null = null;

watch(
  [webrtcTransportPolicy, webrtcFallbackLocale, webrtcServers, webrtcHostCandidateOverrideEnabled, webrtcHostCandidateOverrideIPsText, webrtcHostCandidatePortMin, webrtcHostCandidatePortMax, webrtcSinglePortMuxEnabled, webrtcSinglePortMuxBindPort, webrtcSinglePortMuxPublishPort],
  () => {
    if (isSettingInternally || !canManageRemoteSettings.value) return;

    webrtcSaving.value = true;
    webrtcStatusMessage.value = t('Settings.Saving', '保存中...');

    if (saveTimeout) window.clearTimeout(saveTimeout);
    saveTimeout = window.setTimeout(() => {
      void saveWebRtcSettings();
    }, 1000);
  },
  { deep: true }
);

watch(webrtcSinglePortMuxEnabled, (enabled) => {
  if (enabled) {
    webrtcHostCandidateOverrideEnabled.value = true;
  }
});

watch(webrtcHostCandidateOverrideEnabled, (enabled) => {
  if (!enabled) {
    webrtcSinglePortMuxEnabled.value = false;
  }
});

function applyWebRtcSettings(payload?: WebRtcNetworkSettingsPayload | null) {
  const normalizedPayload = normalizeWebRtcPayload(payload);
  isSettingInternally = true;
  webrtcTransportPolicy.value = normalizedPayload.IceTransportPolicy === 'relay' ? 'relay' : 'all';
  webrtcFallbackLocale.value = normalizedPayload.FallbackLocale || 'zh-CN';
  const servers = normalizedPayload.IceServers?.map((server) => createWebRtcServerForm(server)) ?? [];
  webrtcServers.value = mergeServerDrafts(servers, webrtcServers.value);
  webrtcHostCandidateOverrideEnabled.value = normalizedPayload.HostCandidateOverrideEnabled === true;
  webrtcHostCandidateOverrideIPsText.value = (normalizedPayload.HostCandidateOverrideIPs ?? []).join('\n');
  webrtcHostCandidatePortMin.value = normalizedPayload.HostCandidatePortMin?.toString() ?? '';
  webrtcHostCandidatePortMax.value = normalizedPayload.HostCandidatePortMax?.toString() ?? '';
  webrtcSinglePortMuxEnabled.value = normalizedPayload.SinglePortMuxEnabled === true;
  webrtcSinglePortMuxBindPort.value = normalizedPayload.SinglePortMuxBindPort?.toString() ?? '';
  webrtcSinglePortMuxPublishPort.value = normalizedPayload.SinglePortMuxPublishPort?.toString() ?? '';

  if (skipSaveTimer) window.clearTimeout(skipSaveTimer);
  skipSaveTimer = window.setTimeout(() => {
    isSettingInternally = false;
  }, 100);
}

function buildWebRtcSettingsPayload(): WebRtcNetworkSettingsPayload {
  return normalizeWebRtcPayload({
    IceTransportPolicy: webrtcTransportPolicy.value,
    FallbackLocale: webrtcFallbackLocale.value,
    IceServers: webrtcServers.value
      .map((server) => ({
        Urls: server.urlsText
          .split(/\r?\n/)
          .map((url) => url.trim())
          .filter(Boolean),
        Username: server.username.trim() || null,
        Credential: server.credential || null
      }))
      .filter((server) => (server.Urls?.length ?? 0) > 0),
    HostCandidateOverrideEnabled: webrtcHostCandidateOverrideEnabled.value,
    HostCandidateOverrideIPs: webrtcHostCandidateOverrideIPsText.value
      .split(/\r?\n/)
      .map((ip) => ip.trim())
      .filter(Boolean),
    HostCandidatePortMin: normalizeOptionalPort(webrtcHostCandidatePortMin.value),
    HostCandidatePortMax: normalizeOptionalPort(webrtcHostCandidatePortMax.value),
    SinglePortMuxEnabled: webrtcSinglePortMuxEnabled.value,
    SinglePortMuxBindPort: normalizeOptionalPort(webrtcSinglePortMuxBindPort.value),
    SinglePortMuxPublishPort: normalizeOptionalPort(webrtcSinglePortMuxPublishPort.value)
  });
}

function addWebRtcServer(type: 'stun' | 'turn') {
  webrtcServers.value.push(createDefaultWebRtcServerForm(type));
  isWebRtcServersListExpanded.value = true;
}

function removeWebRtcServer(index: number) {
  webrtcServers.value.splice(index, 1);
}

function resetWebRtcSettings() {
  applyWebRtcSettings({
    IceTransportPolicy: 'all',
    FallbackLocale: webrtcFallbackLocale.value || 'zh-CN',
    IceServers: [{ Urls: ['stun:stun.l.google.com:19302'] }],
    HostCandidateOverrideEnabled: false,
    HostCandidateOverrideIPs: [],
    HostCandidatePortMin: null,
    HostCandidatePortMax: null,
    SinglePortMuxEnabled: false,
    SinglePortMuxBindPort: null,
    SinglePortMuxPublishPort: null
  });
  void saveWebRtcSettings();
}

async function loadWebRtcSettings() {
  if (!canViewRemoteSettings.value) {
    return;
  }

  const response = await apiFetch('/api/settings/webrtc-network');
  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, t('Settings.LoadFailed', '加载失败')));
  }

  applyWebRtcSettings(await response.json());
}

async function saveWebRtcSettings() {
  if (!canManageRemoteSettings.value) {
    return;
  }

  webrtcSaving.value = true;

  try {
    const response = await apiFetch('/api/settings/webrtc-network', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(buildWebRtcSettingsPayload())
    });

    if (!response.ok) {
      throw new Error(await readApiErrorMessage(response, t('Settings.SaveFailed', '保存失败')));
    }

    applyWebRtcSettings(await response.json());
    webrtcStatusMessage.value = t('Settings.SaveSuccess', '保存成功');

    window.setTimeout(() => {
      if (webrtcStatusMessage.value === t('Settings.SaveSuccess', '保存成功')) {
        webrtcStatusMessage.value = '';
      }
    }, 3000);
  } catch (error) {
    console.error('Failed to save WebRTC settings:', error);
    webrtcStatusMessage.value = error instanceof Error ? error.message : t('Settings.SaveFailed', '保存失败');
  } finally {
    webrtcSaving.value = false;
  }
}

onMounted(() => {
  void loadWebRtcSettings().catch((error) => {
    console.error('Failed to load WebRTC settings:', error);
    webrtcStatusMessage.value = error instanceof Error ? error.message : t('Settings.LoadFailed', '加载失败');
  });
});
</script>

<style scoped>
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

.webrtc-single-port-input {
  width: min(320px, 100%);
}

.webrtc-status {
  margin: 12px 0 0;
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.webrtc-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
