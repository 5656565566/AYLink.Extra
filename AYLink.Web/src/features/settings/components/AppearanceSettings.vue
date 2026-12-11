<template>
  <SettingSection :title="t('Settings.Appearance', '外观')">
    <SettingItem
      :title="t('Settings.ThemeMode', '主题模式')"
      :description="t('Settings.ThemeModeDescription', '选择应用程序的亮色或暗色主题')"
    >
      <select class="ui-control ui-select" :value="themeMode" @change="onThemeModeChange">
        <option value="system">{{ t('Settings.ThemeSystem', '跟随系统') }}</option>
        <option value="dark">{{ t('Settings.ThemeDark', '深色') }}</option>
        <option value="light">{{ t('Settings.ThemeLight', '浅色') }}</option>
      </select>
    </SettingItem>
    <SettingItem
      :title="t('Settings.BackgroundEffect', '背景图')"
      :description="t('Settings.BackgroundEffectDescription', '在窗口底层显示背景图片')"
    >
      <ToggleSwitch :model-value="backgroundEnabled" @update:model-value="setBackgroundEnabled" />
    </SettingItem>

    <SettingItem
      v-if="backgroundEnabled"
      :title="t('Settings.BackgroundImages', '管理背景图')"
      :description="t('Settings.BackgroundImagesDescription', '多张图片随机展示，一张固定展示')"
    >
      <button class="ui-control ui-button" @click="showBackgroundDialog = true">{{ t('Settings.Manage', '管理') }}</button>
    </SettingItem>

    <SettingItem
      :title="t('Settings.AccentColor', '强调色')"
      :description="t('Settings.AccentColorDescription', '自定义应用程序的强调颜色')"
    >
      <input
        type="color"
        class="fluent-color-picker"
        :value="accentColor"
        @input="onAccentColorInput"
      />
    </SettingItem>
  </SettingSection>

  <DialogOverlay v-if="showBackgroundDialog" class="dialog-overlay" @click.self="showBackgroundDialog = false">
    <div class="dialog" style="width: 500px; max-width: 90vw;">
      <div class="dialog-header">
        <h3 class="dialog-title">{{ t('Settings.BackgroundImages', '管理背景图') }}</h3>
      </div>
      <div class="dialog-content" style="max-height: 60vh; overflow-y: auto;">
        <div style="display: flex; flex-direction: column; gap: 16px;">
          <div style="display: flex; flex-wrap: wrap; gap: 12px;" v-if="backgroundImages.length > 0">
            <div v-for="img in backgroundImages" :key="img.id" style="position: relative; width: 100px; height: 100px; border-radius: 6px; overflow: hidden; border: 1px solid var(--fluent-stroke-default)">
              <img :src="img.dataUrl" style="width: 100%; height: 100%; object-fit: cover;" />
              <button class="ui-control ui-button" style="position: absolute; top: 4px; right: 4px; width: 24px; height: 24px; padding: 0; min-width: 0; background: rgba(0,0,0,0.6); border: none; color: white; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 14px;" @click="removeBackgroundImage(img.id)">✕</button>
            </div>
          </div>
          <div v-else style="color: var(--fluent-text-secondary); font-size: 14px;">
            {{ t('Settings.NoBackgroundImages', '暂无背景图') }}
          </div>
        </div>
      </div>
      <div class="dialog-footer-grid" style="grid-template-columns: 1fr auto; padding: 16px 20px 20px;">
        <div>
          <label class="ui-control ui-button primary" style="display: inline-flex; align-items: center; justify-content: center; cursor: pointer; margin: 0;">
            {{ t('Settings.UploadImage', '上传图片') }}
            <input type="file" accept="image/*" multiple @change="handleUploadBackground" style="display: none;" />
          </label>
        </div>
        <button class="transparent" @click="showBackgroundDialog = false">{{ t('Common.Close', '关闭') }}</button>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import DialogOverlay from '../../../components/DialogOverlay.vue';
import { ref } from 'vue';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import {
  backgroundEnabled,
  backgroundImages,
  addBackgroundImages,
  removeBackgroundImage,
  setBackgroundEnabled
} from '../../../services/background';
import { useTheme, type ThemeMode } from '../../../services/theme';
import ToggleSwitch from '../../../components/ToggleSwitch.vue';

const { themeMode, accentColor, setThemeMode, setAccentColor } = useTheme();

const { t } = useI18n();

const showBackgroundDialog = ref(false);

function onThemeModeChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value as ThemeMode;
  setThemeMode(value);
}

function onAccentColorInput(event: Event) {
  setAccentColor((event.target as HTMLInputElement).value);
}

async function handleUploadBackground(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;
  await addBackgroundImages(Array.from(input.files));
  input.value = '';
}
</script>

<style scoped>
.fluent-color-picker {
  appearance: none;
  -webkit-appearance: none;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  width: 32px;
  height: 32px;
  border-radius: 4px;
  padding: 0;
  cursor: pointer;
  background: transparent;
  overflow: hidden;
}

.fluent-color-picker::-webkit-color-swatch-wrapper {
  padding: 0;
}

.fluent-color-picker::-webkit-color-swatch {
  border: none;
  border-radius: 3px;
}
</style>
