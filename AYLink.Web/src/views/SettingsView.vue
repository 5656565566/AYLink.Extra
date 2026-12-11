<template>
  <div class="settings-view">
    <div class="settings-content">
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

@media (max-width: 900px) {
  .settings-view {
    padding: 24px 20px;
  }
}
</style>
