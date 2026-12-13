<template>
  <SettingSection :title="t('Settings.General', '通用')">
    <SettingItem
      :title="t('Settings.Language', '语言')"
      :description="t('Settings.LanguageDescription', '选择应用程序的显示语言')"
    >
      <select class="ui-control ui-select" :value="currentLocale" @change="onLocaleChange">
        <option v-for="language in languages" :key="language.locale" :value="language.locale">
          {{ language.name }}
        </option>
      </select>
    </SettingItem>
    <SettingItem
      :title="t('Settings.BackgroundMute', '后台静音')"
      :description="t('Settings.BackgroundMuteDescription', '窗口失去焦点或切到后台时自动静音网页音频')"
    >
      <ToggleSwitch :model-value="backgroundMute" @update:model-value="setBackgroundMute" />
    </SettingItem>
    <SettingItem
      :title="t('Settings.ActiveCastSessionCount', '活跃会话数')"
      :description="t('Settings.ActiveCastSessionCountDescription', '后台投屏保留的音视频连接上限，设为 0 时仅保留远端会话')"
    >
      <input type="number" min="0" step="1" class="ui-control ui-input"
        :aria-label="t('Settings.ActiveCastSessionCount', '活跃会话数')" :value="activeCastSessionCount"
        @change="onActiveCastSessionCountChange" />
    </SettingItem>
    <SettingItem
      :title="t('Settings.NewDisplayDpiMode', 'DPI 跟随')"
      :description="t('Settings.NewDisplayDpiModeDescription', '用于新建显示器和应用投屏时的默认像素密度')"
    >
      <select class="ui-control ui-select" :value="newDisplayDpiMode" @change="onNewDisplayDpiModeChange">
        <option value="disabled">{{ t('Settings.NewDisplayDpiModeDisabled', '禁用') }}</option>
        <option value="auto">{{ t('Settings.NewDisplayDpiModeAuto', '自动') }}</option>
        <option value="custom">{{ t('Settings.NewDisplayDpiModeCustom', '自定义') }}</option>
      </select>
    </SettingItem>
    <SettingItem
      v-if="newDisplayDpiMode === 'custom'"
      :title="t('Settings.NewDisplayDpiValue', '自定义 DPI')"
      :description="t('Settings.NewDisplayDpiValueDescription', '推荐 160-480，该值会作为 new_display 的可选 DPI 参数发送给后端')"
    >
      <input
        type="number"
        min="72"
        max="960"
        step="1"
        class="ui-control ui-input"
        :value="newDisplayDpiValue"
        @change="onNewDisplayDpiValueChange"
      />
    </SettingItem>
    <SettingItem
      :title="t('Settings.PreviewRefreshInterval', '预览刷新间隔')"
      :description="t('Settings.PreviewRefreshIntervalDescription', '首页预览视图中每台设备的自动刷新间隔，单位为秒')"
    >
      <input
        type="number"
        min="2"
        max="300"
        step="1"
        class="ui-control ui-input"
        :value="previewRefreshInterval"
        @change="onPreviewRefreshIntervalChange"
      />
    </SettingItem>
    <SettingItem
      :title="t('Settings.DebugMode', '调试模式')"
      :description="t('Settings.DebugModeDescription', '开启后在投屏悬浮菜单中显示视频统计和诊断入口')"
    >
      <ToggleSwitch :model-value="debugMode" @update:model-value="setDebugMode" />
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { useAppSettings } from '../../../services/appSettings';
import ToggleSwitch from '../../../components/ToggleSwitch.vue';

const { t, currentLocale, languages, setLocale } = useI18n();

const {
  activeCastSessionCount,
  setActiveCastSessionCount,
  backgroundMute,
  newDisplayDpiMode,
  newDisplayDpiValue,
  previewRefreshInterval,
  debugMode,
  setBackgroundMute,
  setNewDisplayDpiMode,
  setNewDisplayDpiValue,
  setPreviewRefreshInterval,
  setDebugMode
} = useAppSettings();

function onActiveCastSessionCountChange(event: Event) {
  const input = event.target as HTMLInputElement;
  setActiveCastSessionCount(input.valueAsNumber);
  input.value = String(activeCastSessionCount.value);
}

function onLocaleChange(event: Event) {
  void setLocale((event.target as HTMLSelectElement).value);
}

function onNewDisplayDpiModeChange(event: Event) {
  const rawValue = (event.target as HTMLSelectElement).value;
  const value = rawValue === 'custom' ? 'custom' : rawValue === 'auto' ? 'auto' : 'disabled';
  setNewDisplayDpiMode(value);
}

function onNewDisplayDpiValueChange(event: Event) {
  setNewDisplayDpiValue(Number((event.target as HTMLInputElement).value));
}

function onPreviewRefreshIntervalChange(event: Event) {
  setPreviewRefreshInterval(Number((event.target as HTMLInputElement).value));
}
</script>

<style scoped>
.ui-input[type="number"] {
  width: 75px;
  text-align: center;
}
</style>
