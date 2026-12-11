<template>
  <div class="setting-section">
    <h3 v-if="title" class="section-title">{{ title }}</h3>
    <div class="section-content">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'SettingSection' });
defineProps({
  title: {
    type: String,
    required: false,
    default: undefined
  }
});
</script>

<style scoped>
.setting-section {
  margin-bottom: 32px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  margin: 0 0 12px;
  color: var(--fluent-text-primary);
}

.section-content {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
</style>
