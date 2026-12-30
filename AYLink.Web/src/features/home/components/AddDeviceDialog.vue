<template>
  <DialogOverlay class="dialog-overlay" @click.self="closeAddDeviceDialog" @keydown.esc.stop="closeAddDeviceDialog">
    <div class="dialog add-device-dialog">
      <div class="dialog-header">
        <h3 class="dialog-title">{{ t('HomeView.AddDevice', '添加设备') }}</h3>
      </div>
      <div class="dialog-content">
        <div class="add-device-mode-switch" role="tablist" :aria-label="t('HomeView.ConnectionType', '连接方式')">
          <button
            type="button"
            role="tab"
            :aria-selected="addDeviceMode === 'wifi'"
            :class="{ active: addDeviceMode === 'wifi' }"
            @click="selectAddDeviceMode('wifi')"
          >
            <Wifi120Regular />
            {{ t('HomeView.NetworkADB', '网络 ADB') }}
          </button>
          <button
            type="button"
            role="tab"
            :aria-selected="addDeviceMode === 'usb'"
            :class="{ active: addDeviceMode === 'usb' }"
            @click="selectAddDeviceMode('usb')"
          >
            <PlugConnected20Regular />
            {{ t('HomeView.LocalUSB', '本地 USB') }}
          </button>
        </div>

        <p v-if="addDeviceMode === 'wifi'" class="dialog-subtitle">
          {{ t('HomeView.AddDeviceSubtitle', '通过网络调试 (Wi-Fi) 连接设备') }}
        </p>
        <p v-else class="dialog-subtitle">
          {{ t('HomeView.AddUSBDeviceSubtitle', '选择一台已连接到 Agent 主机的 USB 调试设备') }}
        </p>

        <div class="form-group">
          <input type="text" v-model="newDeviceName" :placeholder="t('HomeView.DeviceNameOptional', '设备名称 (可选)')" />
        </div>

        <template v-if="addDeviceMode === 'wifi'">
          <div class="form-group">
            <input type="text" v-model="newDeviceIp" :placeholder="t('HomeView.DeviceIpPlaceholder', 'IP 地址 (例如: 127.0.0.1)')" autofocus />
          </div>
          <div class="form-group">
            <input type="text" v-model="newDevicePort" :placeholder="t('HomeView.DevicePortPlaceholder', '端口号 (可选, 默认为 5555)')" />
          </div>
          <div class="form-group">
            <input type="text" v-model="newDevicePairingPort" :placeholder="t('HomeView.PairingPortPlaceholder', '配对端口 (可选 安卓 无线调试配对 流程)')" />
          </div>
          <div class="form-group">
            <input type="text" v-model="newDevicePairingCode" :placeholder="t('HomeView.PairingCodePlaceholder', '配对码 (可选)')" @keyup.enter="addDevice" />
          </div>
        </template>

        <div v-else class="usb-device-picker">
          <div class="usb-device-picker__toolbar">
            <span>{{ t('HomeView.USBDevices', 'USB 设备') }}</span>
            <button
              type="button"
              class="icon-btn"
              :title="t('HomeView.RefreshUSBDevices', '重新扫描 USB 设备')"
              :disabled="loadingUsbDevices"
              @click="fetchUsbDevices"
            >
              <ArrowClockwise20Regular :class="{ spinning: loadingUsbDevices }" />
            </button>
          </div>

          <div v-if="loadingUsbDevices" class="usb-device-state">
            <div class="spinner"></div>
            <span>{{ t('HomeView.ScanningUSBDevices', '正在扫描 USB 设备...') }}</span>
          </div>
          <div v-else-if="usbDiscoveryError" class="usb-device-state usb-device-state--error">
            {{ usbDiscoveryError }}
          </div>
          <div v-else-if="discoveredUsbDevices.length === 0" class="usb-device-state">
            {{ t('HomeView.NoUSBDevices', '未发现本地 USB ADB 设备') }}
          </div>
          <div v-else class="usb-device-list" role="radiogroup" :aria-label="t('HomeView.USBDevices', 'USB 设备')">
            <button
              v-for="device in discoveredUsbDevices"
              :key="device.serial"
              type="button"
              role="radio"
              class="usb-device-option"
              :class="{ selected: selectedUsbSerial === device.serial }"
              :aria-checked="selectedUsbSerial === device.serial"
              :disabled="!isUsbDeviceSelectable(device)"
              @click="selectUsbDevice(device)"
            >
              <span class="usb-device-option__radio" aria-hidden="true"></span>
              <span class="usb-device-option__info">
                <span class="usb-device-option__name">{{ device.model || t('Devices.UnknownDevice', '未知设备') }}</span>
                <span class="usb-device-option__serial">{{ device.serial }}</span>
              </span>
              <span
                class="usb-device-option__status"
                :class="{ available: isADBDeviceOnline(device) && !isUsbDeviceAdded(device.serial) }"
              >
                {{ getUsbDeviceStatusText(device) }}
              </span>
            </button>
          </div>
        </div>
        <div v-if="addError" class="error-msg">{{ addError }}</div>
      </div>
      <div class="dialog-footer-grid">
        <button
          class="primary"
          @click="addDevice"
          :disabled="adding || (addDeviceMode === 'usb' && !canAddSelectedUsbDevice)"
        >
          {{ addDeviceActionText }}
        </button>
        <button class="transparent" @click="closeAddDeviceDialog">{{ t('Common.Cancel', '取消') }}</button>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue';
import { ArrowClockwise20Regular, Wifi120Regular, PlugConnected20Regular } from '@vicons/fluent';
import DialogOverlay from '../../../components/DialogOverlay.vue';
import { useI18n } from '../../../composables/useI18n';
import { apiFetch, readApiErrorMessage } from '../../../utils/api';
import type { DeviceSummary } from '../../../types/devices';
import { isAbortError } from '../../../lib/async/abort';
import { createLatestRequestController } from '../../../lib/async/latestRequest';
import { isStoredDevice, isADBDeviceOnline, type ADBStatusResponse, type DiscoveredADBDevice } from '../deviceConnection';

interface AddDevicePayload {
  Serial: string;
  Name?: string;
  PairingPort?: number;
  PairingCode?: string;
}
type AddDeviceMode = 'wifi' | 'usb';

const props = defineProps<{ devices: DeviceSummary[] }>();
const emit = defineEmits<{ close: []; added: [] }>();
const { t } = useI18n();

const adding = ref(false);

const addError = ref('');

const addDeviceMode = ref<AddDeviceMode>('wifi');

const discoveredUsbDevices = ref<DiscoveredADBDevice[]>([]);

const selectedUsbSerial = ref('');

const loadingUsbDevices = ref(false);

const usbDiscoveryError = ref('');

const newDeviceName = ref('');

const newDeviceIp = ref('');

const newDevicePort = ref<string>('');

const newDevicePairingPort = ref<string>('');

const newDevicePairingCode = ref('');

const usbDevicesRequest = createLatestRequestController();

const canAddSelectedUsbDevice = computed(() => {
  const selected = discoveredUsbDevices.value.find((device) => device.serial === selectedUsbSerial.value);
  return selected !== undefined && isADBDeviceOnline(selected) && !isUsbDeviceAdded(selected.serial);
});

const addDeviceActionText = computed(() => {
  if (addDeviceMode.value === 'usb') {
    return adding.value
      ? t('HomeView.Adding', '添加中...')
      : t('HomeView.Add', '添加');
  }
  return adding.value
    ? t('HomeView.Connecting', '连接中...')
    : t('HomeView.Connect', '连接');
});

const isUsbDeviceAdded = (serial: string) => {
  return props.devices.some((device) => isStoredDevice(device, serial));
};

const isUsbDeviceSelectable = (device: DiscoveredADBDevice) => {
  return isADBDeviceOnline(device) && !isUsbDeviceAdded(device.serial);
};

const getUsbDeviceStatusText = (device: DiscoveredADBDevice) => {
  if (isUsbDeviceAdded(device.serial)) {
    return t('HomeView.USBDeviceAdded', '已添加');
  }
  if (isADBDeviceOnline(device)) {
    return t('HomeView.USBDeviceAvailable', '可添加');
  }
  if (device.state.trim().toLowerCase() === 'unauthorized') {
    return t('HomeView.USBDeviceUnauthorized', '等待授权');
  }
  return t('HomeView.USBDeviceUnavailable', '不可用');
};

const fetchUsbDevices = async () => {
  const { requestId, signal } = usbDevicesRequest.begin();
  loadingUsbDevices.value = true;
  usbDiscoveryError.value = '';

  try {
    const response = await apiFetch('/api/adb/status', {
      signal,
      timeoutMs: 5000,
    });
    if (signal.aborted || !usbDevicesRequest.isLatest(requestId)) {
      return;
    }
    if (!response.ok) {
      usbDiscoveryError.value = await readApiErrorMessage(
        response,
        t('HomeView.USBDiscoveryFailed', '无法读取本机 ADB 设备')
      );
      discoveredUsbDevices.value = [];
      selectedUsbSerial.value = '';
      return;
    }

    const data = await response.json().catch(() => null) as ADBStatusResponse | null;
    if (signal.aborted || !usbDevicesRequest.isLatest(requestId)) return;
    discoveredUsbDevices.value = Array.isArray(data?.devices)
      ? data.devices.filter((device) => device.transport === 'usb' && Boolean(device.serial?.trim()))
      : [];

    const selectedStillAvailable = discoveredUsbDevices.value.some((device) => (
      device.serial === selectedUsbSerial.value && isUsbDeviceSelectable(device)
    ));
    if (!selectedStillAvailable) {
      selectedUsbSerial.value = discoveredUsbDevices.value.find(isUsbDeviceSelectable)?.serial || '';
    }
  } catch (error) {
    if (!signal.aborted && !isAbortError(error) && usbDevicesRequest.isLatest(requestId)) {
      discoveredUsbDevices.value = [];
      selectedUsbSerial.value = '';
      usbDiscoveryError.value = t('HomeView.USBDiscoveryFailed', '无法读取本机 ADB 设备');
    }
  } finally {
    if (!signal.aborted && usbDevicesRequest.isLatest(requestId)) {
      loadingUsbDevices.value = false;
    }
    usbDevicesRequest.finalize(requestId);
  }
};

const selectAddDeviceMode = (mode: AddDeviceMode) => {
  addDeviceMode.value = mode;
  addError.value = '';
  if (mode === 'usb') {
    void fetchUsbDevices();
  }
};

const selectUsbDevice = (device: DiscoveredADBDevice) => {
  if (isUsbDeviceSelectable(device)) {
    selectedUsbSerial.value = device.serial;
  }
};

const resetAddDeviceForm = () => {
  emit('close');
  addDeviceMode.value = 'wifi';
  newDeviceName.value = '';
  newDeviceIp.value = '';
  newDevicePort.value = '';
  newDevicePairingPort.value = '';
  newDevicePairingCode.value = '';
  discoveredUsbDevices.value = [];
  selectedUsbSerial.value = '';
  loadingUsbDevices.value = false;
  usbDiscoveryError.value = '';
  addError.value = '';
};

const closeAddDeviceDialog = () => {
  usbDevicesRequest.cancel();
  resetAddDeviceForm();
};

const addDevice = async () => {
  if (addDeviceMode.value === 'wifi' && !newDeviceIp.value.trim()) {
    addError.value = t('Devices.IPRequired', '请输入 IP 地址');
    return;
  }
  if (addDeviceMode.value === 'usb' && !canAddSelectedUsbDevice.value) {
    addError.value = t('HomeView.SelectUSBDevice', '请选择一台可添加的 USB 设备');
    return;
  }

  adding.value = true;
  addError.value = '';

  const port = newDevicePort.value.trim() || '5555';
  const serial = addDeviceMode.value === 'usb'
    ? selectedUsbSerial.value
    : `${newDeviceIp.value.trim()}:${port}`;
  const payload: AddDevicePayload = { Serial: serial };

  if (newDeviceName.value.trim()) {
    payload.Name = newDeviceName.value.trim();
  }

  const pairingPort = Number.parseInt(newDevicePairingPort.value.trim(), 10);
  if (addDeviceMode.value === 'wifi' && !Number.isNaN(pairingPort) && newDevicePairingCode.value.trim()) {
    payload.PairingPort = pairingPort;
    payload.PairingCode = newDevicePairingCode.value.trim();
  }

  try {
    const response = await apiFetch('/api/devices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      addError.value = await readApiErrorMessage(response, t('Devices.AddFailed', '添加失败'));
      return;
    }

    await response.json().catch(() => null);
    closeAddDeviceDialog();
    emit('added');
  } catch (error) {
    addError.value = t('Common.NetworkRequestFailed', '网络请求失败');
  } finally {
    adding.value = false;
  }
};

onUnmounted(() => usbDevicesRequest.dispose());
</script>

<style scoped>
@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes slideUp {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.spinning {
  animation: spin 0.8s linear infinite;
}

.usb-device-option__status.available {
  color: var(--fluent-accent-default);
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--fluent-control-fill-secondary);
  border-top-color: var(--fluent-accent-default);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--fluent-control-fill-default);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  color: var(--fluent-text-primary);
  padding: 0;
  transition: all 0.2s ease;
}

.icon-btn svg {
  width: 16px;
  height: 16px;
}

.icon-btn:hover {
  background: var(--fluent-control-fill-secondary);
}

.icon-btn:active {
  background: var(--fluent-control-fill-tertiary);
  transform: scale(0.96);
}

/* 对话框 */
.dialog-overlay {
  background-color: var(--fluent-overlay-subtle);
  z-index: 1000;
  animation: fadeIn 0.2s ease;
}

.dialog {
  background-color: var(--fluent-bg-layer);
  border: 1px solid var(--fluent-stroke-secondary);
  border-radius: 8px;
  width: 400px;
  max-width: 90vw;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  animation: slideUp 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  flex-direction: column;
}

.dialog-header {
  padding: 16px 24px;
}

.dialog-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
}

.dialog-subtitle {
  font-size: 14px;
  margin-top: 0;
  margin-bottom: 16px;
  color: var(--fluent-text-primary);
}

.dialog-content {
  padding: 0 24px 24px;
}

.add-device-dialog {
  width: 460px;
}

.add-device-mode-switch {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  margin-bottom: 16px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  background: var(--fluent-control-fill-default);
}

.add-device-mode-switch button {
  min-width: 0;
  height: 36px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--fluent-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.add-device-mode-switch button:hover {
  background: var(--fluent-control-fill-secondary);
  color: var(--fluent-text-primary);
}

.add-device-mode-switch button.active {
  background: var(--fluent-bg-layer);
  color: var(--fluent-text-primary);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
}

.add-device-mode-switch svg {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.form-group label {
  font-size: 14px;
}

.form-group input {
  width: 100%;
}

.usb-device-picker {
  margin-top: 4px;
}

.usb-device-picker__toolbar {
  min-height: 32px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--fluent-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.usb-device-picker__toolbar .icon-btn {
  width: 28px;
  height: 28px;
}

.usb-device-picker__toolbar svg {
  width: 17px;
  height: 17px;
}

.usb-device-list {
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.usb-device-option {
  width: 100%;
  min-height: 58px;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--fluent-text-primary);
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  text-align: left;
}

.usb-device-option:hover:not(:disabled) {
  background: var(--fluent-control-fill-secondary);
}

.usb-device-option.selected {
  border-color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-secondary);
}

.usb-device-option:disabled {
  opacity: 0.62;
  cursor: default;
}

.usb-device-option__radio {
  width: 16px;
  height: 16px;
  border: 1px solid var(--fluent-stroke-strong, var(--fluent-text-secondary));
  border-radius: 50%;
  position: relative;
}

.usb-device-option.selected .usb-device-option__radio::after {
  content: '';
  position: absolute;
  inset: 3px;
  border-radius: 50%;
  background: var(--fluent-accent-default);
}

.usb-device-option__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.usb-device-option__name,
.usb-device-option__serial {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.usb-device-option__name {
  font-size: 14px;
  font-weight: 600;
}

.usb-device-option__serial {
  color: var(--fluent-text-secondary);
  font-family: var(--font-mono, Consolas, monospace);
  font-size: 12px;
}

.usb-device-option__status {
  color: var(--fluent-text-secondary);
  font-size: 12px;
  white-space: nowrap;
}

.usb-device-state {
  min-height: 96px;
  padding: 16px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  color: var(--fluent-text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
  font-size: 13px;
}

.usb-device-state--error {
  color: var(--fluent-status-danger);
}

.error-msg {
  color: var(--fluent-status-danger);
  font-size: 12px;
  margin-top: 8px;
}

.dialog-footer-grid {
  padding: 16px 24px;
  background-color: var(--fluent-bg-solid);
  border-top: 1px solid var(--fluent-stroke-default);
  border-radius: 0 0 8px 8px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.dialog-footer-grid button {
  width: 100%;
  justify-content: center;
}

@media (width < 960px) {
  .add-device-dialog {
    max-width: calc(100vw - 24px);
    max-height: calc(100dvh - 24px);
  }

  .dialog-content {
    padding: 0 18px 10px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .dialog-header,
  .dialog-footer-grid {
    padding: 16px 18px;
  }

  .dialog-title {
    font-size: 18px;
  }

  .add-device-mode-switch button {
    white-space: nowrap;
    padding-inline: 2px;
    gap: 5px;
  }

  .form-group input,
  .dialog-footer-grid button {
    height: 36px;
  }
}

@media (max-width: 520px) {
  .usb-device-option {
    grid-template-columns: 16px minmax(0, 1fr);
  }

  .usb-device-option__status {
    grid-column: 2;
  }
}

@media (width < 360px) {
  .dialog-content,
  .dialog-footer-grid,
  .dialog-header {
    padding-inline: 12px;
  }
}
</style>
