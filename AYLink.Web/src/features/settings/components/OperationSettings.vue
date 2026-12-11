<template>
  <SettingSection :title="t('Settings.Operation', '操作')">
    <SettingItem
      :title="t('Settings.AdaptivePointerSampling', '自适应采样')"
      :description="t('Settings.AdaptivePointerSamplingDescription', '根据控制通道积压情况自动在 120 / 60 / 30Hz 间调整触控移动采样频率')"
    >
      <ToggleSwitch :model-value="adaptivePointerSampling" @update:model-value="setAdaptivePointerSampling" />
    </SettingItem>
    <SettingItem
      :title="t('Settings.PointerSamplingRate', '自定义采样')"
      :description="t('Settings.PointerSamplingRateDescription', '关闭自适应采样后，手动选择触控移动的固定采样频率')"
    >
      <select class="ui-control ui-select" :value="pointerSamplingRateHz" :disabled="adaptivePointerSampling" @change="onPointerSamplingRateChange">
        <option :value="120">120Hz</option>
        <option :value="60">60Hz</option>
        <option :value="30">30Hz</option>
      </select>
    </SettingItem>
    <SettingItem
      :title="t('Settings.WeakNetworkMode', '弱网模式')"
      :description="t('Settings.WeakNetworkModeDescription', '关闭自适应采样后启用更保守的触控发送策略，优先保证操作不堆积')"
    >
      <ToggleSwitch :model-value="weakNetworkMode" @update:model-value="setWeakNetworkMode" :disabled="adaptivePointerSampling" />
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { useAppSettings } from '../../../services/appSettings';
import ToggleSwitch from '../../../components/ToggleSwitch.vue';

const { t } = useI18n();

const {
  adaptivePointerSampling,
  pointerSamplingRateHz,
  weakNetworkMode,
  setAdaptivePointerSampling,
  setPointerSamplingRateHz,
  setWeakNetworkMode
} = useAppSettings();

function onPointerSamplingRateChange(event: Event) {
  setPointerSamplingRateHz(Number((event.target as HTMLSelectElement).value));
}
</script>
