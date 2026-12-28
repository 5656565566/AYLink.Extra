<template>
  <div class="page-container">
    <div class="header">
      <div class="title-bar">
        <button class="transparent icon-btn back-btn" @click="goBack" :disabled="saving">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10.5 3.5L6 8L10.5 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span class="back-text">{{ saving ? t('Settings.Saving', '保存中...') : t('Common.Back', '返回') }}</span>
        </button>
        <h2 class="title">{{ deviceName }}</h2>
      </div>
    </div>

    <div class="content-area">
      <div v-if="loading" class="empty-state">
        <div class="spinner"></div>
        <p>{{ t('DeviceSettings.Loading', '加载设置中...') }}</p>
      </div>
      <div v-else-if="loadError" class="empty-state" role="alert">{{ loadError }}</div>
      <div v-else :key="`settings-${revision}`" class="settings-content" :inert="resetting">
        <SettingSection :title="t('DeviceSettings.Main', '主要设置')">
          <SettingItem
            :title="t('DeviceSettings.Video', '启用视频')"
            :description="t('DeviceSettings.VideoDescription', '请求服务端发送视频流，关闭时不显示画面')"
          >
            <ToggleSwitch compact :model-value="settings.Video" @update:model-value="toggleSetting('Video')" />
            <span class="toggle-label">{{ settings.Video ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>

          <SettingItem
            :title="t('DeviceSettings.Audio', '启用音频')"
            :description="t('DeviceSettings.AudioDescription', '请求服务端发送音频流，需要 Android 11+，关闭时不捕获音频')"
          >
            <ToggleSwitch compact :model-value="settings.Audio" @update:model-value="toggleSetting('Audio')" />
            <span class="toggle-label">{{ settings.Audio ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>

          <SettingItem
            :title="t('DeviceSettings.Control', '启用设备控制')"
            :description="t('DeviceSettings.ControlDescription', '请求服务端监听并处理控制事件（如点击、按键），关闭则为纯观看模式')"
          >
            <ToggleSwitch compact :model-value="settings.Control" @update:model-value="toggleSetting('Control')" />
            <span class="toggle-label">{{ settings.Control ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
        </SettingSection>

        <SettingSection :title="t('DeviceSettings.StreamQuality', '流媒体质量')">
          <SettingItem
            :title="t('DeviceSettings.MaxSize', '最大分辨率')"
            :description="t('DeviceSettings.MaxSizeDescription', '最大分辨率，不影响屏幕比例，缩放最长的边')"
          >
            <DeviceSettingEditor field="MaxSize" :title="t('DeviceSettings.MaxSize', '最大分辨率')" :value="settings.MaxSize" @change="editField" />
          </SettingItem>

          <SettingItem
            :title="t('DeviceSettings.VideoBitRate', '视频比特率')"
            :description="t('DeviceSettings.VideoRateHelp', '码率越高，画面细节越丰富，占用的带宽也越大')"
          >
            <DeviceSettingEditor field="VideoBitRate" :title="t('DeviceSettings.VideoBitRate', '视频比特率')" :value="settings.VideoBitRate" @change="editField" />
          </SettingItem>

          <SettingItem
            :title="t('DeviceSettings.MaxFps', '最大帧率')"
            :description="t('DeviceSettings.MaxFpsDescription', '请求服务端编码的最大帧率')"
          >
            <DeviceSettingEditor field="MaxFps" :title="t('DeviceSettings.MaxFps', '最大帧率')" :value="settings.MaxFps" @change="editField" />
          </SettingItem>

          <SettingItem
            :title="t('DeviceSettings.AudioBitRate', '音频比特率')"
            :description="t('DeviceSettings.AudioRateHelp', '较高的码率可以保留更多声音细节')"
          >
            <DeviceSettingEditor field="AudioBitRate" :title="t('DeviceSettings.AudioBitRate', '音频比特率')" :value="settings.AudioBitRate" @change="editField" />
          </SettingItem>
        </SettingSection>

        <SettingSection :title="t('DeviceSettings.InputSource', '输入源')">
          <SettingItem
            :title="t('DeviceSettings.VideoSource', '视频源')"
            :description="t('DeviceSettings.VideoSourceDescription', '请求视频源，display 表示屏幕内容，camera 表示摄像头')"
          >
            <select class="fluent-select" :value="settings.VideoSource" @change="choose('VideoSource', $event)">
              <option value="display">{{ t('DeviceSettings.VideoSourceDisplay', 'display') }}</option>
              <option value="camera">{{ t('DeviceSettings.VideoSourceCamera', 'camera') }}</option>
            </select>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.AudioSource', '音频源')"
            :description="t('DeviceSettings.AudioSourceDescription', '请求音频源，output 表示设备内部播放的声音，mic 表示麦克风')"
          >
            <select class="fluent-select" :value="settings.AudioSource" @change="choose('AudioSource', $event)">
              <option value="output">{{ t('DeviceSettings.AudioSourceOutput', 'output') }}</option>
              <option value="mic">{{ t('DeviceSettings.AudioSourceMic', 'mic') }}</option>
            </select>
          </SettingItem>
        </SettingSection>

        <SettingSection :title="t('DeviceSettings.PowerAndInteraction', '电源与交互')">
          <SettingItem
            :title="t('DeviceSettings.StayAwake', '保持设备唤醒')"
            :description="t('DeviceSettings.StayAwakeDescription', '请求服务端持有一个 Wakelock，防止设备在连接期间自动休眠')"
          >
            <ToggleSwitch compact :model-value="settings.StayAwake" @update:model-value="toggleSetting('StayAwake')" />
            <span class="toggle-label">{{ settings.StayAwake ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.ShowTouches', '显示触摸操作')"
            :description="t('DeviceSettings.ShowTouchesDescription', '请求服务端开启“显示触摸操作”的开发者选项功能')"
          >
            <ToggleSwitch compact :model-value="settings.ShowTouches" @update:model-value="toggleSetting('ShowTouches')" />
            <span class="toggle-label">{{ settings.ShowTouches ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.PowerOn', '连接时点亮屏幕')"
            :description="t('DeviceSettings.PowerOnDescription', '启动时，请求服务端唤醒并点亮屏幕')"
          >
            <ToggleSwitch compact :model-value="settings.PowerOn" @update:model-value="toggleSetting('PowerOn')" />
            <span class="toggle-label">{{ settings.PowerOn ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.PowerOffOnClose', '断开时关闭屏幕')"
            :description="t('DeviceSettings.PowerOffOnCloseDescription', '客户端断开连接时，请求服务端执行关闭屏幕操作')"
          >
            <ToggleSwitch compact :model-value="settings.PowerOffOnClose" @update:model-value="toggleSetting('PowerOffOnClose')" />
            <span class="toggle-label">{{ settings.PowerOffOnClose ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.ScreenOffTimeout', '无操作自动息屏')"
            :description="t('DeviceSettings.TimeoutHelp', '投屏期间，设备在指定时间内没有操作就会息屏')"
          >
            <DeviceSettingEditor field="ScreenOffTimeout" :title="t('DeviceSettings.ScreenOffTimeout', '无操作自动息屏')" :value="settings.ScreenOffTimeout" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.HidKeyboard', '键盘 HID 输入')"
            :description="t('DeviceSettings.HidKeyboardDescription', '使用虚拟 HID 键盘设备进行输入（需要 Android 12+）')"
          >
            <ToggleSwitch compact :model-value="settings.HidKeyboard" @update:model-value="toggleSetting('HidKeyboard')" />
            <span class="toggle-label">{{ settings.HidKeyboard ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.HidMouse', '鼠标 HID 输入')"
            :description="t('DeviceSettings.HidMouseDescription', '使用虚拟 HID 鼠标设备进行输入（需要 Android 12+），投屏页面按下 ALT 锁定鼠标')"
          >
            <ToggleSwitch compact :model-value="settings.HidMouse" @update:model-value="toggleSetting('HidMouse')" />
            <span class="toggle-label">{{ settings.HidMouse ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
        </SettingSection>

        <SettingSection :title="t('DeviceSettings.CameraSection', '摄像头专属设置')" :description="t('DeviceSettings.CameraSectionDescription', '当视频源为摄像头时生效')">
          <SettingItem
            :title="t('DeviceSettings.CameraFacing', '摄像头朝向')"
            :description="t('DeviceSettings.CameraFacingDescription', '选择摄像头朝向')"
          >
            <select class="fluent-select" :value="settings.CameraFacing" @change="choose('CameraFacing', $event)">
              <option value="front">{{ t('DeviceSettings.CameraFacingFront', 'front') }}</option>
              <option value="back">{{ t('DeviceSettings.CameraFacingBack', 'back') }}</option>
              <option value="external">{{ t('DeviceSettings.CameraFacingExternal', 'external') }}</option>
            </select>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.CameraId', '摄像头ID')"
            :description="t('DeviceSettings.CameraIdDescription', '要使用的摄像头 ID')"
          >
            <DeviceSettingEditor field="CameraId" :title="t('DeviceSettings.CameraId', '摄像头 ID')" :value="settings.CameraId" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.CameraSize', '摄像头分辨率')"
            :description="t('DeviceSettings.CameraSizeDescription', '期望的摄像头分辨率')"
          >
            <DeviceSettingEditor field="CameraSize" :title="t('DeviceSettings.CameraSize', '摄像头分辨率')" :value="settings.CameraSize" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.CameraFps', '摄像头帧率')"
            :description="t('DeviceSettings.CameraFpsDescription', '期望的摄像头帧率')"
          >
            <DeviceSettingEditor field="CameraFps" :title="t('DeviceSettings.CameraFps', '摄像头帧率')" :value="settings.CameraFps" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.CameraHighSpeed', '摄像头高速模式')"
            :description="t('DeviceSettings.CameraHighSpeedDescription', '是否启用摄像头高速模式')"
          >
            <ToggleSwitch compact :model-value="settings.CameraHighSpeed" @update:model-value="toggleSetting('CameraHighSpeed')" />
            <span class="toggle-label">{{ settings.CameraHighSpeed ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
        </SettingSection>

        <SettingSection :title="t('DeviceSettings.Advanced', '高级设置')">
          <SettingItem
            :title="t('DeviceSettings.AudioDup', '音频转发到扬声器')"
            :description="t('DeviceSettings.AudioDupDescription', '请求服务端在捕获音频的同时，也将其路由到设备扬声器播放')"
          >
            <ToggleSwitch compact :model-value="settings.AudioDup" @update:model-value="toggleSetting('AudioDup')" />
            <span class="toggle-label">{{ settings.AudioDup ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.VdDestroyContent', '虚拟显示器关闭行为')"
            :description="t('DeviceSettings.VdDestroyContentDescription', '销毁内容')"
          >
            <ToggleSwitch compact :model-value="settings.VdDestroyContent" @update:model-value="toggleSetting('VdDestroyContent')" />
            <span class="toggle-label">{{ settings.VdDestroyContent ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.VdSystemDecorations', '虚拟显示器启用系统主题')"
            :description="t('DeviceSettings.VdSystemDecorationsDescription', '系统主题')"
          >
            <ToggleSwitch compact :model-value="settings.VdSystemDecorations" @update:model-value="toggleSetting('VdSystemDecorations')" />
            <span class="toggle-label">{{ settings.VdSystemDecorations ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.NewDisplay', '新的显示器参数')"
            :description="t('DeviceSettings.NewDisplayDescription', '创建显示器')"
          >
            <DeviceSettingEditor field="NewDisplay" :title="t('DeviceSettings.NewDisplay', '新的显示器参数')" :value="settings.NewDisplay" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.FlexDisplay', '自适应显示器大小')"
            :description="t('DeviceSettings.FlexDisplayDescription', '调整窗口大小时，自动同步虚拟显示器尺寸')"
          >
            <ToggleSwitch compact :model-value="settings.FlexDisplay" @update:model-value="toggleSetting('FlexDisplay')" />
            <span class="toggle-label">{{ settings.FlexDisplay ? t('Common.On', 'On') : t('Common.Off', 'Off') }}</span>
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.VideoEncoder', '指定视频编码器')"
            :description="t('DeviceSettings.VideoEncoderDescription', '请求服务端使用的特定视频编码器名称')"
          >
            <DeviceSettingEditor field="VideoEncoder" :title="t('DeviceSettings.VideoEncoder', '指定视频编码器')" :value="settings.VideoEncoder" :encoders="videoEncoders" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.AudioEncoder', '指定音频编码器')"
            :description="t('DeviceSettings.AudioEncoderDescription', '请求服务端使用的特定音频编码器名称')"
          >
            <DeviceSettingEditor field="AudioEncoder" :title="t('DeviceSettings.AudioEncoder', '指定音频编码器')" :value="settings.AudioEncoder" :encoders="audioEncoders" @change="editField" />
          </SettingItem>
          <SettingItem
            :title="t('DeviceSettings.CodecOptions', '编码器高级选项')"
            :description="t('DeviceSettings.CodecOptionsDescription', '为音视频编码器设置高级键值对选项，格式: key:type=value,key2:type=value...')"
          >
            <DeviceSettingEditor field="CodecOptions" :title="t('DeviceSettings.CodecOptions', '编码器高级选项')" :value="settings.CodecOptions" @change="editField" />
          </SettingItem>
        </SettingSection>

        <div class="actions-row">
          <button class="transparent" :disabled="saving" @click="resetToDefaults">
            {{ t('Settings.RestoreDefaults', '恢复默认设置') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
// 浏览器返回后重新进入同一设备，也要等前一页的整份配置写入完成。
const deviceWrites = new Map<string, Promise<void>>();

function enqueueWrite(id: string, operation: () => Promise<void>) {
  const previous = deviceWrites.get(id) ?? Promise.resolve();
  const current = previous.then(operation).finally(() => {
    if (deviceWrites.get(id) === current) deviceWrites.delete(id);
  });
  deviceWrites.set(id, current);
}
</script>

<script setup lang="ts">
import ToggleSwitch from '../components/ToggleSwitch.vue';
import { ref, reactive, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from '../composables/useI18n';
import { apiFetch, readApiErrorMessage, resolveApiErrorMessage } from '../utils/api';
import { useNotification } from '../services/notification';
import DeviceSettingEditor from './DeviceSettingEditor.vue';
import { compatibleEncoders, type EditorField } from './deviceSettingFields';
import SettingSection from '../components/SettingSection.vue';
import SettingItem from '../components/SettingItem.vue';

defineOptions({ name: 'DeviceSettingsView' });

const route = useRoute();

const router = useRouter();

const { t } = useI18n();

const deviceId = computed(() => String(route.params.id || '').trim());

const deviceName = ref(t('DeviceSettings.Title', '设备设置'));

const loading = ref(true);

const notification = useNotification();
const resetting = ref(false);
const revision = ref(0);
const loadError = ref('');
const encoders = ref<unknown>([]);
const videoEncoders = computed(() => compatibleEncoders(encoders.value, 'video', settings.VideoCodec));
const audioEncoders = computed(() => compatibleEncoders(encoders.value, 'audio', settings.AudioCodec));

const leaving = ref(false);

const createDefaultSettings = () => ({
  Video: true,
  Audio: true,
  Control: true,
  VideoCodec: 'h264',
  MaxSize: null as number | null,
  VideoBitRate: null as number | null,
  MaxFps: null as number | null,
  AudioCodec: 'opus',
  AudioBitRate: null as number | null,
  VideoSource: 'display',
  AudioSource: 'output',
  StayAwake: false,
  ShowTouches: false,
  PowerOn: true,
  PowerOffOnClose: false,
  ScreenOffTimeout: -1,
  HidKeyboard: false,
  HidMouse: false,
  CameraFacing: 'front',
  CameraId: '',
  CameraSize: '',
  CameraFps: '',
  CameraHighSpeed: false,
  AudioDup: false,
  VdDestroyContent: true,
  VdSystemDecorations: true,
  NewDisplay: '',
  FlexDisplay: false,
  VideoEncoder: '',
  AudioEncoder: '',
  CodecOptions: ''
});

type DeviceSettings = ReturnType<typeof createDefaultSettings>;
type BooleanSettingKey = {
  [Key in keyof DeviceSettings]: DeviceSettings[Key] extends boolean ? Key : never;
}[keyof DeviceSettings];

const settings = reactive(createDefaultSettings());
const pending = ref<Partial<DeviceSettings>[]>([]);
const saving = computed(() => resetting.value || pending.value.length > 0);
let confirmed = createDefaultSettings();
let generation = 0;

interface DeviceListItem {
  Id?: string | number;
  Name?: string;
  Serial?: string;
}

const normalizeNullableInteger = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeNullableFloat = (value: unknown): number | null => {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeOptionalText = (value: unknown) => String(value ?? '').trim();

const normalizeScreenOffTimeout = (value: unknown): number => {
  const normalized = normalizeNullableInteger(value);
  return normalized ?? -1;
};

const normalizeSettingsPayload = (payload?: Partial<typeof settings> | null) => {
  const normalized = {
    ...createDefaultSettings(),
    ...(payload || {})
  };

  normalized.MaxSize = normalizeNullableInteger(normalized.MaxSize);
  normalized.VideoBitRate = normalizeNullableInteger(normalized.VideoBitRate);
  normalized.MaxFps = normalizeNullableFloat(normalized.MaxFps);
  normalized.AudioBitRate = normalizeNullableInteger(normalized.AudioBitRate);
  normalized.ScreenOffTimeout = normalizeScreenOffTimeout(normalized.ScreenOffTimeout);
  normalized.CameraId = normalizeOptionalText(normalized.CameraId);
  normalized.CameraSize = normalizeOptionalText(normalized.CameraSize);
  normalized.CameraFps = normalizeOptionalText(normalized.CameraFps);
  normalized.NewDisplay = normalizeOptionalText(normalized.NewDisplay);
  normalized.VideoEncoder = normalizeOptionalText(normalized.VideoEncoder);
  normalized.AudioEncoder = normalizeOptionalText(normalized.AudioEncoder);
  normalized.CodecOptions = normalizeOptionalText(normalized.CodecOptions);

  return normalized;
};

const navigateAway = async () => {
  const fallbackRoute = { name: 'home' as const };
  const currentFullPath = route.fullPath;

  if (window.history.length > 1) {
    router.back();
    await new Promise((resolve) => window.setTimeout(resolve, 0));
    if (route.fullPath !== currentFullPath) {
      return;
    }
  }

  await router.push(fallbackRoute);
};

const goBack = async () => {
  if (leaving.value || saving.value) {
    return;
  }

  leaving.value = true;
  try {
    await navigateAway();
  } finally {
    leaving.value = false;
  }
};

async function requestSettings(id: string, method: 'GET' | 'PUT' | 'DELETE', body?: DeviceSettings) {
  const response = await apiFetch(`/api/devices/${id}/settings`, {
    method,
    ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  const failure = t('DeviceSettings.RequestFailed', '设备设置请求失败');
  if (!response.ok) throw new Error(await readApiErrorMessage(response, failure));

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error(failure);
  return normalizeSettingsPayload(payload);
}

function save(change: Partial<DeviceSettings>) {
  const id = deviceId.value;
  const version = generation;
  pending.value.push(change);
  Object.assign(settings, change);

  enqueueWrite(id, async () => {
    try {
      // PUT 替换完整配置。只合并当前操作，避免提前提交尚未确认的修改。
      const latest = await requestSettings(id, 'GET');
      if (version === generation) confirmed = latest;
      const saved = await requestSettings(id, 'PUT', { ...latest, ...change });
      if (version === generation) confirmed = saved;
    } catch (error) {
      const title = t('Common.SaveFailed', '保存失败');
      notification.show({ type: 'error', title, message: resolveApiErrorMessage(error, title) });
    } finally {
      if (version === generation) {
        pending.value.shift();
        Object.assign(settings, confirmed, ...pending.value);
      }
    }
  });
}

function toggleSetting(key: BooleanSettingKey) {
  save({ [key]: !settings[key] });
}

function choose(key: 'VideoSource' | 'AudioSource' | 'CameraFacing', event: Event) {
  if (event.target instanceof HTMLSelectElement) save({ [key]: event.target.value });
}

function editField(key: EditorField, value: string | number | null) {
  save({ [key]: value });
}

function resetToDefaults() {
  if (saving.value) return;
  const id = deviceId.value;
  const version = generation;
  resetting.value = true;
  enqueueWrite(id, async () => {
    try {
      const defaults = await requestSettings(id, 'DELETE');
      if (version !== generation) return;
      confirmed = defaults;
      Object.assign(settings, defaults);
      revision.value++;
    } catch (error) {
      const title = t('DeviceSettings.ResetFailed', '重置失败');
      notification.show({ type: 'error', title, message: resolveApiErrorMessage(error, title) });
    } finally {
      if (version === generation) resetting.value = false;
    }
  });
}

async function loadEncoders(id: string, signal: AbortSignal) {
  const title = t('DeviceSettings.EncodersFailed', '获取编码器列表失败');
  try {
    const response = await apiFetch(`/api/devices/${id}/encoders`, { signal });
    if (!response.ok) throw new Error(await readApiErrorMessage(response, title));
    const payload: unknown = await response.json();
    if (!signal.aborted) encoders.value = payload;
  } catch (error) {
    if (!signal.aborted) notification.show({ type: 'error', title, message: resolveApiErrorMessage(error, title) });
  }
}

watch(deviceId, async (id, _, onCleanup) => {
  const controller = new AbortController();
  const { signal } = controller;
  onCleanup(() => controller.abort());
  generation++;
  loading.value = true;
  pending.value = [];
  resetting.value = false;
  loadError.value = '';
  encoders.value = [];
  deviceName.value = t('DeviceSettings.Title', '设备设置');
  const failure = t('DeviceSettings.LoadFailed', '加载设备设置失败');
  try {
    if (!id) throw new Error(failure);
    const response = await apiFetch('/api/devices', { signal });
    if (response.ok) {
      const devices: DeviceListItem[] = await response.json();
      if (signal.aborted) return;
      const device = devices.find(item => String(item.Id) === id);
      deviceName.value = device?.Name || device?.Serial || deviceName.value;
    }

    await deviceWrites.get(id);
    if (signal.aborted) return;
    const loaded = await requestSettings(id, 'GET');
    if (signal.aborted) return;
    confirmed = loaded;
    Object.assign(settings, loaded);
    void loadEncoders(id, signal);
  } catch (error) {
    if (!signal.aborted) loadError.value = resolveApiErrorMessage(error, failure);
  } finally {
    if (!signal.aborted) loading.value = false;
  }
}, { immediate: true });
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.header {
  padding: 16px 24px;
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.title-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

.back-btn {
  position: absolute;
  left: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 4px;
  transition: opacity 0.2s ease;
}

.back-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.back-text {
  font-size: 14px;
}

.title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.content-area {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: var(--fluent-text-secondary);
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--fluent-control-fill-secondary);
  border-top-color: var(--fluent-accent-default);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 12px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.settings-content {
  max-width: 800px;
  margin: 0 auto;
}

.toggle-label {
  font-size: 14px;
  font-weight: 600;
  min-width: 24px;
}

.fluent-select {
  width: 180px;
  padding: 6px 32px 6px 12px;
  font-size: 14px;
  background-color: var(--fluent-control-fill-secondary);
  border: 1px solid var(--fluent-stroke-default);
  color: var(--fluent-text-primary);
  border-radius: 4px;
  transition: all 0.2s ease;
}

.fluent-select:focus {
  outline: none;
  border-color: var(--fluent-accent-default);
  background-color: var(--fluent-control-fill-default);
}

/* 保留原生选择与键盘行为；支持自定义选择器的浏览器使用 Fluent 弹层。 */
@supports (appearance: base-select) and selector(::picker(select)) {
  .settings-content :deep(select),
  .settings-content :deep(select::picker(select)) {
    appearance: base-select;
  }

  .settings-content :deep(select::picker-icon) { display: none; }

  .settings-content :deep(select::picker(select)) {
    min-width: anchor-size(width);
    max-width: calc(100vw - 24px);
    max-height: min(320px, 50vh);
    margin-block: 4px;
    padding: 4px;
    border: 1px solid var(--fluent-stroke-default);
    border-radius: var(--fluent-radius-medium);
    background-color: var(--fluent-bg-layer);
    box-shadow: 0 4px 16px rgb(0 0 0 / 16%), 0 1px 3px rgb(0 0 0 / 10%);
  }

  .settings-content :deep(option) {
    position: relative;
    min-height: 34px;
    padding: 6px 14px;
    border-radius: var(--fluent-radius-small);
    background-color: transparent;
    overflow-wrap: anywhere;
    white-space: normal;
    cursor: pointer;
  }

  .settings-content :deep(option::checkmark) { display: none; }
  .settings-content :deep(option:focus) { outline: none; }
  .settings-content :deep(option:focus-visible:not(:checked)) {
    outline: 1px solid var(--fluent-stroke-focus);
    outline-offset: -1px;
  }

  .settings-content :deep(option[data-manual]) { margin-top: 7px; }
  .settings-content :deep(option[data-manual]::after) {
    content: '';
    position: absolute;
    inset: -4px 6px auto;
    height: 1px;
    background-color: var(--fluent-stroke-default);
  }

  .settings-content :deep(option:checked),
  .settings-content :deep(option:hover) {
    background-color: var(--fluent-control-fill-secondary);
  }

  .settings-content :deep(option:checked::before) {
    content: '';
    position: absolute;
    left: 3px;
    top: 50%;
    transform: translateY(-50%);
    width: 3px;
    height: 16px;
    border-radius: 2px;
    background-color: var(--fluent-accent-default);
  }
}

.actions-row {
  display: flex;
  align-items: center;
  margin-top: 32px;
}

@media (max-width: 640px) {
  .content-area { padding: 18px 12px; }
  .settings-content :deep(.setting-item) {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
    padding: 13px 14px;
  }
  .settings-content :deep(.setting-action) { margin-left: 0; max-width: 100%; }
}
</style>
