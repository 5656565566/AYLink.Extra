<template>
  <div class="workspace-tabs">
    <button
      v-for="tab in tabs"
      :key="tab.key"
      type="button"
      class="workspace-tab"
      :class="{ 'workspace-tab--active': tab.key === activeKey }"
      @click="$emit('select', tab.key)"
    >
      <span class="workspace-tab__label">{{ tab.title }}</span>
      <span
        v-if="tab.closable !== false"
        class="workspace-tab__close"
        @click.stop="$emit('close', tab.key)"
      >
        ×
      </span>
    </button>
    <div v-if="tabs.length === 0" class="workspace-tab workspace-tab--empty">
      {{ t('Common.EmptyTabs', '新标签页') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { type PropType } from 'vue';
import { useI18n } from '../composables/useI18n';
import type { WorkspaceTabItem } from './WorkspaceTabs';

defineOptions({ name: 'WorkspaceTabs' });
defineProps({
  tabs: {
    type: Array as PropType<WorkspaceTabItem[]>,
    required: true
  },
  activeKey: {
    type: String,
    required: true
  }
});
defineEmits({
  select: (key: string) => typeof key === 'string',
  close: (key: string) => typeof key === 'string'
});

const { t } = useI18n();
</script>

<style scoped>
.workspace-tabs {
  display: flex;
  align-items: stretch;
  gap: 0;
  height: 38px;
  padding: 6px 10px 0;
  background: var(--fluent-bg-base);
  border-bottom: 1px solid var(--fluent-stroke-default);
  overflow-x: auto;
  flex-shrink: 0;
}

.workspace-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: 0;
  width: clamp(120px, 15vw, 200px);
  max-width: 200px;
  height: 32px;
  padding: 0 10px 0 12px;
  border: 1px solid transparent;
  border-bottom: none;
  border-radius: 6px 6px 0 0;
  color: var(--fluent-text-secondary);
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
  transition: background 0.2s, color 0.2s, border-color 0.2s;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 0;
  flex: 0 0 auto;
}

.workspace-tab:hover {
  background: rgba(255, 255, 255, 0.06);
  color: var(--fluent-text-primary);
}

.workspace-tab--active {
  color: var(--fluent-text-primary);
  background: var(--fluent-bg-layer);
  border-color: var(--fluent-stroke-default);
  border-bottom-color: var(--fluent-bg-layer);
  z-index: 1;
}

.workspace-tab--active::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 5px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--fluent-accent-default);
  transform: translateY(-50%);
}

.workspace-tab--active:hover {
  background: var(--fluent-bg-layer);
}

.workspace-tab__label {
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: left;
}

.workspace-tab__close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  font-size: 12px;
  line-height: 1;
  opacity: 0.58;
  transition: all 0.2s;
  color: var(--fluent-text-tertiary);
  flex: 0 0 auto;
}

.workspace-tab:hover .workspace-tab__close,
.workspace-tab--active .workspace-tab__close {
  opacity: 0.9;
}

.workspace-tab__close:hover {
  background: rgba(255, 255, 255, 0.1);
  opacity: 1 !important;
  color: var(--fluent-text-primary);
}

.workspace-tab--empty {
  width: clamp(120px, 15vw, 200px);
  background: rgba(255, 255, 255, 0.015);
  border-color: rgba(255, 255, 255, 0.04);
  pointer-events: none;
  color: var(--fluent-text-tertiary);
}

:deep(.workspace-tab__icon) {
  width: 16px;
  height: 16px;
  opacity: 0.7;
}
</style>
