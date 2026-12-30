<template>
  <div class="settings-view">
    <div class="settings-content settings-pickers">
      <GeneralSettings />
      <OperationSettings />
      <AppearanceSettings />
      <InputMappingSettings />
      <AboutSettings />
      <LocalWebRtcSettings />
      <RemoteWebRtcSettings />
      <AccountSettings />
      <DeviceGroupSettings />
    </div>
  </div>
</template>

<script setup lang="ts">
import GeneralSettings from '../features/settings/components/GeneralSettings.vue';
import OperationSettings from '../features/settings/components/OperationSettings.vue';
import AppearanceSettings from '../features/settings/components/AppearanceSettings.vue';
import InputMappingSettings from '../features/settings/components/InputMappingSettings.vue';
import AboutSettings from '../features/settings/components/AboutSettings.vue';
import LocalWebRtcSettings from '../features/settings/components/LocalWebRtcSettings.vue';
import RemoteWebRtcSettings from '../features/settings/components/RemoteWebRtcSettings.vue';
import AccountSettings from '../features/settings/components/AccountSettings.vue';
import DeviceGroupSettings from '../features/settings/components/DeviceGroupSettings.vue';
</script>

<style src="../features/settings/settingsControls.css"></style>

<style scoped>
.settings-view {
  padding: 32px 40px;
  height: 100%;
  overflow-y: auto;
  box-sizing: border-box;
}

.settings-content {
  max-width: 800px;
  margin: 0 auto;
}

.settings-content :deep(select.ui-select) {
  width: 180px;
  max-width: 100%;
  height: 32px;
  padding-block: 0;
  background-size: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.settings-content :deep(select.ui-select:disabled) {
  opacity: 0.45;
  cursor: default;
}

@media (max-width: 900px) {
  .settings-view {
    padding: 24px 20px;
  }
}

@media (max-width: 560px) {
  .settings-content :deep(.setting-item:has(select.ui-select)) {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }
  .settings-content :deep(.setting-action:has(select.ui-select)) {
    margin-left: 0;
    max-width: 100%;
  }
}
</style>
