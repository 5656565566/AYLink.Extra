<template>
  <div class="page-container">
    <WorkspaceTabs
      :tabs="tabItems"
      :active-key="activeTabKey"
      @select="activateTab"
      @close="closeTab">
      <template #icon>
        <svg class="workspace-tab__icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5.5 3.5C4 3.5 3.5 4.5 3.5 6V7C3.5 7.5 3 8 2.5 8C3 8 3.5 8.5 3.5 9V10C3.5 11.5 4 12.5 5.5 12.5M10.5 3.5C12 3.5 12.5 4.5 12.5 6V7C12.5 7.5 13 8 13.5 8C13 8 12.5 8.5 12.5 9V10C12.5 11.5 12 12.5 10.5 12.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </template>
    </WorkspaceTabs>

    <div class="content-area">
      <div v-if="!activeTab" class="empty-state">
        <svg class="empty-state__icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M9 5C9 5 7 5 7 8C7 10 5 11 5 12C5 13 7 14 7 16C7 19 9 19 9 19M15 5C15 5 17 5 17 8C17 10 19 11 19 12C19 13 17 14 17 16C17 19 15 19 15 19" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="empty-state__title">{{ t('TerminalPage.NoDeviceSelected', '未选中设备') }}</div>
        <div class="empty-state__desc">{{ t('TerminalPage.OpenFromHome', '请在首页选择一个设备来启动终端') }}</div>
      </div>

      <div
        v-for="tab in tabs"
        :key="tab.key"
        v-show="tab.key === activeTabKey"
        class="terminal-panel"
      >
        <div class="terminal-host" :ref="(el) => setTerminalHost(tab.key, el)"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@xterm/xterm/css/xterm.css';
import WorkspaceTabs from '../components/WorkspaceTabs.vue';
import { useTerminalWorkspace } from '../features/terminal/useTerminalWorkspace';

defineOptions({ name: 'TerminalView' });

const {
  t,
  tabs,
  activeTabKey,
  activeTab,
  tabItems,
  setTerminalHost,
  activateTab,
  closeTab
} = useTerminalWorkspace();
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background-color: transparent;
}

.content-area {
  flex: 1;
  min-height: 0;
  position: relative;
  background-color: transparent;
}

.empty-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 10;
  background: transparent;
}

.empty-state__icon {
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  color: var(--fluent-text-tertiary);
}

.empty-state__title {
  font-size: 18px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  margin-bottom: 8px;
}

.empty-state__desc {
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.terminal-panel {
  width: 100%;
  height: 100%;
}

.terminal-host {
  width: 100%;
  height: 100%;
  padding: 8px 12px;
}

:deep(.xterm) {
  height: 100%;
}

:deep(.xterm-viewport) {
  background-color: transparent !important;
}

:deep(.xterm-scrollable-element) {
  background-color: transparent !important;
}

:deep(.xterm-viewport::-webkit-scrollbar) {
  width: 10px;
}

:deep(.xterm-viewport::-webkit-scrollbar-thumb) {
  background-color: rgba(255, 255, 255, 0.2);
  border-radius: 5px;
}

:deep(.xterm-viewport::-webkit-scrollbar-track) {
  background: transparent;
}
</style>
