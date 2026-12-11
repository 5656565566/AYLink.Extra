<template>
  <SettingSection :title="t('Settings.InputMapping', '按键映射')">
    <SettingItem
      :title="t('Settings.InputMappingProfiles', '方案管理')"
      :description="t('Settings.InputMappingProfilesDescription', '按键映射到触控的方案管理，同时也是在这里选择方案 / 关闭功能')"
    >
      <button class="ui-control ui-button" @click="openInputMappingProfiles">{{ t('Settings.Manage', '管理') }}</button>
    </SettingItem>
    <SettingItem
      :title="t('Settings.InputMappingMouseCaptureKey', '鼠标捕获按键')"
      :description="t('Settings.InputMappingMouseCaptureKeyDescription', '用于进入或退出鼠标捕获，默认 Alt')"
    >
      <button type="button" class="key-capture-btn" @click="startInputMappingKeyCapture('mouseCapture')">
        {{ capturingInputMappingKey === 'mouseCapture' ? t('Settings.KeyCaptureWaiting', '按下按键...') : inputMappingMouseCaptureKey }}
      </button>
    </SettingItem>
    <SettingItem
      :title="t('Settings.InputMappingMouseSensitivity', '鼠标灵敏度')"
      :description="t('Settings.InputMappingMouseSensitivityDescription', '用于视角滑动映射的全局倍率')"
    >
      <input
        class="ui-control ui-input key-input"
        type="number"
        min="0.1"
        max="5"
        step="0.1"
        :value="inputMappingMouseSensitivity"
        @change="onInputMappingMouseSensitivityChange"
      />
    </SettingItem>
    <SettingItem
      :title="t('Settings.InputMappingToggleHintsKey', '关闭按键提示')"
      :description="t('Settings.InputMappingToggleHintsKeyDescription', '显示或隐藏投屏上的按键提示，默认 ~')"
    >
      <button type="button" class="key-capture-btn" @click="startInputMappingKeyCapture('toggleHints')">
        {{ capturingInputMappingKey === 'toggleHints' ? t('Settings.KeyCaptureWaiting', '按下按键...') : inputMappingToggleHintsKey }}
      </button>
    </SettingItem>
    <SettingItem
      :title="t('Settings.InputMappingPauseToggleKey', '暂停 / 恢复映射')"
      :description="t('Settings.InputMappingPauseToggleKeyDescription', '临时暂停或恢复当前按键映射，默认 -')"
    >
      <button type="button" class="key-capture-btn" @click="startInputMappingKeyCapture('pauseToggle')">
        {{ capturingInputMappingKey === 'pauseToggle' ? t('Settings.KeyCaptureWaiting', '按下按键...') : inputMappingPauseToggleKey }}
      </button>
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { storageKeys } from '../../../core/storage/keys';

const { t } = useI18n();

const router = useRouter();

const inputMappingMouseCaptureKey = ref(localStorage.getItem(storageKeys.inputMapping.mouseCaptureKey) || 'Alt');

const inputMappingMouseSensitivity = ref(localStorage.getItem(storageKeys.inputMapping.mouseSensitivity) || '1');

const inputMappingToggleHintsKey = ref(localStorage.getItem(storageKeys.inputMapping.toggleHintsKey) || '~');

const inputMappingPauseToggleKey = ref(localStorage.getItem(storageKeys.inputMapping.pauseToggleKey) || '-');

const capturingInputMappingKey = ref<'' | 'mouseCapture' | 'toggleHints' | 'pauseToggle'>('');

function formatCapturedInputMappingKey(event: KeyboardEvent) {
  if (event.code === 'AltLeft' || event.code === 'AltRight') return 'Alt';
  if (event.code === 'ControlLeft' || event.code === 'ControlRight') return 'Ctrl';
  if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') return 'Shift';
  if (event.code === 'MetaLeft' || event.code === 'MetaRight') return 'Meta';
  if (event.code === 'Backquote') return event.shiftKey ? '~' : '`';
  if (event.code === 'Minus') return '-';
  if (event.code.startsWith('Key') || event.code.startsWith('Digit') || event.code.startsWith('Numpad')) {
    return event.code;
  }
  return event.key && event.key !== 'Unidentified' ? event.key : event.code;
}

function saveInputMappingKeySetting(kind: typeof capturingInputMappingKey.value, value: string) {
  if (kind === 'mouseCapture') {
    inputMappingMouseCaptureKey.value = value || 'Alt';
    localStorage.setItem(storageKeys.inputMapping.mouseCaptureKey, inputMappingMouseCaptureKey.value);
  } else if (kind === 'toggleHints') {
    inputMappingToggleHintsKey.value = value || '~';
    localStorage.setItem(storageKeys.inputMapping.toggleHintsKey, inputMappingToggleHintsKey.value);
  } else if (kind === 'pauseToggle') {
    inputMappingPauseToggleKey.value = value || '-';
    localStorage.setItem(storageKeys.inputMapping.pauseToggleKey, inputMappingPauseToggleKey.value);
  }
}

function startInputMappingKeyCapture(kind: typeof capturingInputMappingKey.value) {
  capturingInputMappingKey.value = kind;
}

function handleInputMappingKeyCapture(event: KeyboardEvent) {
  if (!capturingInputMappingKey.value) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  if (event.code === 'Escape') {
    capturingInputMappingKey.value = '';
    return;
  }

  const captured = formatCapturedInputMappingKey(event).trim();
  saveInputMappingKeySetting(capturingInputMappingKey.value, captured);
  capturingInputMappingKey.value = '';
}

function onInputMappingMouseSensitivityChange(event: Event) {
  const rawValue = ((event.target as HTMLInputElement).value || '1').trim();
  const numeric = Number(rawValue);
  const normalized = Number.isFinite(numeric) ? String(Math.min(5, Math.max(0.1, numeric))) : '1';
  inputMappingMouseSensitivity.value = normalized;
  localStorage.setItem(storageKeys.inputMapping.mouseSensitivity, normalized);
}

function openInputMappingProfiles() {
  router.push({ name: 'input-mapping-profiles', query: { mode: 'manage' } });
}

onMounted(() => window.addEventListener('keydown', handleInputMappingKeyCapture, true));
onUnmounted(() => window.removeEventListener('keydown', handleInputMappingKeyCapture, true));
</script>

<style scoped>
.key-input {
  width: 132px;
}

.key-capture-btn {
  width: 132px;
  min-height: 38px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  border-radius: 8px;
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.05));
  color: var(--fluent-text-primary);
  font-size: 14px;
  cursor: pointer;
}

.key-capture-btn:hover {
  background: var(--fluent-control-fill-secondary, rgba(255, 255, 255, 0.08));
}
</style>
