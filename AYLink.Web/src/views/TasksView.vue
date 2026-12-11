<template>
  <div class="page-container">
    <WorkspaceTabs
      :tabs="tabItems"
      :active-key="activeTabKey"
      @select="activateTab"
      @close="closeTab">
      <template #icon>
        <svg class="workspace-tab__icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.2"/><path d="M8 4.5V8.5L10.5 10.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
      </template>
    </WorkspaceTabs>

    <div class="content-area">
      <div class="task-toolbar">
        <div class="task-toolbar__filters">
          <span class="task-search-label">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" stroke-width="1.3"/>
              <path d="M10.5 10.5L13.5 13.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
            </svg>
            <span>{{ t('TaskPage.SearchLabel', '搜索') }}</span>
          </span>
          <input
            v-model="searchText"
            class="task-search"
            type="search"
            :placeholder="t('TaskPage.SearchWatermark', '搜索任务名称或任务来源...')" />
          <FluentDropdown
            v-model="statusFilter"
            :options="statusOptions"
            width="140px" />
          <div class="task-toolbar__separator" aria-hidden="true"></div>
          <button class="task-command" type="button" @click="clearFilters">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
            </svg>
            <span>{{ t('TaskPage.ClearFilter', '清空条件') }}</span>
          </button>
          <button class="task-command" type="button" @click="createNewTab">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M4 2.5H10.5L13 5V13.5H4V2.5Z" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>
              <path d="M10.5 2.5V5H13M6.5 9H10.5M8.5 7V11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
            </svg>
            <span>{{ t('TaskPage.CreateNewTab', '新标签页') }}</span>
          </button>
          <button class="task-command" type="button" @click="refreshTasks">
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M11.5 4.5H14V2M13.5 4.25C12.4 2.9 10.8 2 9 2C5.7 2 3 4.7 3 8M4.5 11.5H2V14M2.5 11.75C3.6 13.1 5.2 14 7 14C10.3 14 13 11.3 13 8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
            <span>{{ t('TasksView.Refresh', '刷新') }}</span>
          </button>
        </div>
      </div>

      <div class="task-table-frame">
        <div class="task-table-header">
          <div>{{ t('TaskPage.ColumnTitle', '任务名称') }}</div>
          <div>{{ t('TaskPage.ColumnSource', '任务来源') }}</div>
          <div>{{ t('TaskPage.ColumnStatus', '状态') }}</div>
          <div>{{ t('TaskPage.ColumnProgress', '进度') }}</div>
          <div>{{ t('TaskPage.ColumnDetail', '详情') }}</div>
        </div>

        <div v-if="!hasTasks" class="empty-state">
          <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="8" cy="8" r="6" stroke="currentColor" stroke-width="1.2"/>
            <path d="M8 4.5V8.5L10.5 10.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
          </svg>
          <p>{{ t('TasksView.EmptyOverview', '当前没有可显示的任务') }}</p>
        </div>

        <div v-else class="task-table-body">
          <div
            v-for="task in filteredTasks"
            :key="task.id"
            class="task-table-row"
            :class="{ selected: selectedTask?.id === task.id }"
            @click="selectTask(task)"
            @contextmenu.prevent="onTaskContextMenu($event, task)">
            <div class="task-cell task-title">{{ task.title }}</div>
            <div class="task-cell">{{ task.source }}</div>
            <div class="task-cell task-status" :class="statusClass(task.status)">{{ statusLabel(task.status) }}</div>
            <div class="task-cell task-progress-cell">
              <span>{{ formatProgress(task) }}</span>
              <div class="task-progress" :class="{ indeterminate: task.isIndeterminate && task.status === 'running' }">
                <div
                  class="task-progress__bar"
                  :style="{ width: task.isIndeterminate && task.status === 'running' ? '38%' : `${task.progress}%` }">
                </div>
              </div>
            </div>
            <div class="task-cell task-detail">{{ task.detail }}</div>
          </div>
        </div>
      </div>

      <div class="task-status-bar">
        <span>{{ summaryText }}</span>
      </div>

      <Teleport to="body">
        <div
          v-if="contextMenu.show"
          class="task-context-menu"
          :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
          @click.stop>
          <button v-if="contextMenu.task?.isCancelable" type="button" @click="cancelSelectedTask">
            {{ t('TaskPage.CancelTask', '取消任务') }}
          </button>
          <button v-if="contextMenu.task && contextMenu.task.status !== 'running'" type="button" @click="removeSelectedTask">
            {{ t('TaskPage.RemoveTask', '移除任务') }}
          </button>
          <div class="task-context-menu__separator"></div>
          <button type="button" @click="fillSourceFilter">
            {{ t('TaskPage.FillSourceFilter', '按选中来源过滤') }}
          </button>
          <button type="button" @click="fillStatusFilter">
            {{ t('TaskPage.FillStatusFilter', '按选中状态过滤') }}
          </button>
          <button type="button" @click="clearInactiveFromMenu">
            {{ t('TaskPage.ClearInactiveTasks', '清空未活跃事件') }}
          </button>
        </div>
      </Teleport>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import FluentDropdown from '../components/FluentDropdown.vue';
import WorkspaceTabs from '../components/WorkspaceTabs.vue';
import { useI18n } from '../composables/useI18n';
import { persistSessionTabs, restoreSessionTabs } from '../features/workspace/sessionTabs';
import { useTaskService, type TaskItem, type TaskItemStatus } from '../services/tasks';
import type { SessionTabItem } from '../types/workspace';

defineOptions({ name: 'TasksView' });

const { t } = useI18n();
const taskService = useTaskService();

interface SimpleTab extends SessionTabItem {
  title: string;
  closable?: boolean;
  searchKeyword?: string;
  statusFilter?: TaskItemStatus | 'all';
}

const STORAGE_KEY = 'aylink_task_tabs';
const ACTIVE_KEY = 'aylink_task_active_tab';
const DEFAULT_TAB_KEY = 'tasks-default';

const tabs = ref<SimpleTab[]>([]);
const activeTabKey = ref('');
const searchText = ref('');
const statusFilter = ref<TaskItemStatus | 'all'>('all');
const selectedTask = ref<TaskItem | null>(null);
const contextMenu = ref({
  show: false,
  x: 0,
  y: 0,
  task: null as TaskItem | null
});

const activeTab = computed(() => tabs.value.find((tab) => tab.key === activeTabKey.value) ?? null);
const tabItems = computed(() => tabs.value.map((tab) => (
  tab.key === DEFAULT_TAB_KEY ? { ...tab, closable: false } : tab
)));
const statusOptions = computed(() => [
  { value: 'all' as const, label: t('TasksView.StatusAll', '全部') },
  { value: 'running' as const, label: t('TasksView.StatusRunning', '运行中') },
  { value: 'completed' as const, label: t('TasksView.StatusCompleted', '已完成') },
  { value: 'cancelled' as const, label: t('TasksView.StatusCancelled', '已取消') },
  { value: 'failed' as const, label: t('TasksView.StatusFailed', '失败') },
]);
const filteredTasks = computed(() => {
  const keyword = searchText.value.trim().toLowerCase();
  return taskService.tasks.value.filter((task) => {
    if (statusFilter.value !== 'all' && task.status !== statusFilter.value) {
      return false;
    }

    if (!keyword) {
      return true;
    }

    return task.title.toLowerCase().includes(keyword)
      || task.source.toLowerCase().includes(keyword)
      || task.detail.toLowerCase().includes(keyword);
  });
});
const hasTasks = computed(() => filteredTasks.value.length > 0);
const summaryText = computed(() => t('TasksView.ResultSummary', '共 {0} 条任务', filteredTasks.value.length));
const filterDescription = computed(() => {
  const parts: string[] = [];
  if (searchText.value.trim()) {
    parts.push(t('TaskPage.SearchTabPart', '搜索：{0}', searchText.value.trim()));
  }
  if (statusFilter.value !== 'all') {
    parts.push(t('TaskPage.StatusTabPart', '状态：{0}', statusLabel(statusFilter.value)));
  }
  return parts.length ? parts.join(' · ') : t('TasksView.FilterAll', '全部任务');
});

const isSimpleTab = (item: unknown): item is SimpleTab => {
  return !!item
    && typeof item === 'object'
    && typeof (item as SimpleTab).key === 'string'
    && typeof (item as SimpleTab).title === 'string';
};

const buildFilterTabTitle = () => {
  if (!searchText.value.trim() && statusFilter.value === 'all') {
    return t('TasksView.FilterAll', '全部任务');
  }

  return filterDescription.value;
};

const persistTabs = () => {
  persistSessionTabs(STORAGE_KEY, ACTIVE_KEY, tabs.value, activeTabKey.value);
};

const persistActiveTabFilter = () => {
  const tab = activeTab.value;
  if (!tab) {
    return;
  }

  tab.searchKeyword = searchText.value;
  tab.statusFilter = statusFilter.value;
  persistTabs();
};

const ensureDefaultTab = () => {
  let changed = false;
  const defaultTab = tabs.value.find((tab) => tab.key === DEFAULT_TAB_KEY);
  if (defaultTab) {
    if (defaultTab.closable !== false) {
      defaultTab.closable = false;
      changed = true;
    }
  } else {
    tabs.value.unshift({
      key: DEFAULT_TAB_KEY,
      title: t('TasksView.OverviewTab', '总览'),
      statusFilter: 'all',
      closable: false
    });
    changed = true;
  }

  if (!activeTabKey.value || !tabs.value.some((tab) => tab.key === activeTabKey.value)) {
    activeTabKey.value = DEFAULT_TAB_KEY;
    changed = true;
  }

  if (changed) {
    persistTabs();
  }
};

const activateTab = (tabKey: string) => {
  const tab = tabs.value.find((item) => item.key === tabKey);
  activeTabKey.value = tabKey;
  searchText.value = tab?.searchKeyword ?? '';
  statusFilter.value = tab?.statusFilter ?? 'all';
  selectedTask.value = null;
  persistTabs();
};

const closeTab = (tabKey: string) => {
  if (tabKey === DEFAULT_TAB_KEY) {
    return;
  }

  const index = tabs.value.findIndex((tab) => tab.key === tabKey);
  if (index < 0) return;

  tabs.value.splice(index, 1);
  activeTabKey.value = tabs.value[index]?.key ?? tabs.value[index - 1]?.key ?? DEFAULT_TAB_KEY;
  persistTabs();
};

const clearFilters = () => {
  searchText.value = '';
  statusFilter.value = 'all';
  persistActiveTabFilter();
};

const statusLabel = (status: TaskItemStatus) => {
  return statusOptions.value.find((option) => option.value === status)?.label ?? status;
};

const statusClass = (status: TaskItemStatus) => {
  return `task-status--${status}`;
};

const formatProgress = (task: TaskItem) => {
  if (task.isIndeterminate && task.status === 'running') {
    return t('TasksView.ProgressIndeterminate', '处理中');
  }

  return `${Math.round(task.progress)}%`;
};

const refreshTasks = () => {
  selectedTask.value = null;
};

const createNewTab = () => {
  const key = `tasks-${Date.now()}`;
  const title = buildFilterTabTitle();
  tabs.value.push({
    key,
    title,
    searchKeyword: searchText.value,
    statusFilter: statusFilter.value
  });
  activeTabKey.value = key;
  persistTabs();
};

const selectTask = (task: TaskItem) => {
  selectedTask.value = task;
};

const onTaskContextMenu = (event: MouseEvent, task: TaskItem) => {
  selectedTask.value = task;
  contextMenu.value = {
    show: true,
    x: Math.min(event.clientX, window.innerWidth - 190),
    y: Math.min(event.clientY, window.innerHeight - 190),
    task
  };
};

const closeContextMenu = () => {
  contextMenu.value.show = false;
};

const cancelSelectedTask = () => {
  taskService.requestCancel(contextMenu.value.task ?? selectedTask.value);
  closeContextMenu();
};

const removeSelectedTask = () => {
  taskService.remove(contextMenu.value.task ?? selectedTask.value);
  selectedTask.value = null;
  closeContextMenu();
};

const fillSourceFilter = () => {
  const task = contextMenu.value.task ?? selectedTask.value;
  if (!task?.source) {
    return;
  }

  searchText.value = task.source;
  persistActiveTabFilter();
  closeContextMenu();
};

const fillStatusFilter = () => {
  const task = contextMenu.value.task ?? selectedTask.value;
  if (!task) {
    return;
  }

  statusFilter.value = task.status;
  persistActiveTabFilter();
  closeContextMenu();
};

const clearInactiveFromMenu = () => {
  taskService.clearInactive();
  selectedTask.value = null;
  closeContextMenu();
};

watch([searchText, statusFilter], () => {
  persistActiveTabFilter();
});

onMounted(() => {
  document.addEventListener('click', closeContextMenu);
  try {
    const restored = restoreSessionTabs(STORAGE_KEY, ACTIVE_KEY, isSimpleTab);
    tabs.value = restored.tabs;
    activeTabKey.value = restored.activeTabKey;
  } catch {
    tabs.value = [];
    activeTabKey.value = '';
  }

  ensureDefaultTab();
  const tab = activeTab.value;
  searchText.value = tab?.searchKeyword ?? '';
  statusFilter.value = tab?.statusFilter ?? 'all';
});

onUnmounted(() => {
  document.removeEventListener('click', closeContextMenu);
});
</script>

<style scoped>
.page-container { display: flex; flex-direction: column; height: 100%; }

.content-area {
  flex: 1;
  position: relative;
  display: flex;
  min-height: 0;
  flex-direction: column;
  padding: 16px;
  gap: 12px;
}

.task-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
}

.task-toolbar__filters {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.task-search-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  color: var(--fluent-text-primary);
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}

.task-search-label svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.task-command {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 0 8px;
  background: transparent;
  color: var(--fluent-text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}

.task-command svg {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.task-command:hover {
  background: var(--fluent-control-fill-secondary);
}

.task-command:active {
  background: var(--fluent-control-fill-tertiary);
  transform: none;
}

.task-toolbar__separator {
  width: 1px;
  height: 24px;
  margin: 0 2px;
  background: var(--fluent-stroke-default);
}

.task-search {
  height: 32px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  outline: none;
  width: min(260px, 28vw);
  padding: 0 10px;
}

.task-search:hover {
  background: var(--fluent-control-fill-secondary);
}

.task-search:focus {
  border-color: var(--fluent-stroke-secondary);
  border-bottom-color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-default);
  box-shadow: inset 0 -1px 0 0 var(--fluent-accent-default);
}

.task-table-frame {
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  background: var(--fluent-bg-layer);
  overflow: hidden;
}

.task-table-header,
.task-table-row {
  display: grid;
  grid-template-columns: minmax(130px, 150px) minmax(130px, 160px) 120px 180px minmax(220px, 1fr);
  align-items: center;
}

.task-table-header {
  min-height: 38px;
  border-bottom: 1px solid var(--fluent-stroke-default);
  padding: 0 12px;
  color: var(--fluent-text-primary);
  font-size: 13px;
  font-weight: 600;
}

.task-table-body {
  min-height: 0;
  flex: 1;
  overflow: auto;
}

.task-table-row {
  min-height: 38px;
  border-bottom: 1px solid color-mix(in srgb, var(--fluent-stroke-default) 72%, transparent);
  padding: 0 12px;
  color: var(--fluent-text-secondary);
  cursor: default;
}

.task-table-row:hover {
  background: var(--fluent-control-fill-secondary);
}

.task-table-row.selected {
  background: var(--fluent-control-fill-default);
}

.task-table-row:last-child {
  border-bottom: 0;
}

.task-cell {
  min-width: 0;
  overflow: hidden;
  padding-right: 12px;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-title {
  color: var(--fluent-text-primary);
}

.task-status {
  color: var(--fluent-text-secondary);
}

.task-status--completed { color: var(--fluent-status-success); }
.task-status--failed { color: var(--fluent-status-danger); }
.task-status--cancelled { color: var(--fluent-status-warning); }

.task-progress-cell {
  display: grid;
  grid-template-columns: 44px minmax(72px, 1fr);
  align-items: center;
  gap: 8px;
}

.task-progress {
  position: relative;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--fluent-control-fill-secondary);
}

.task-progress__bar {
  height: 100%;
  min-width: 4px;
  border-radius: inherit;
  background: var(--fluent-accent-default);
  transition: width 0.18s ease;
}

.task-progress.indeterminate .task-progress__bar {
  animation: task-progress-indeterminate 1.2s ease-in-out infinite;
}

.task-detail {
  color: var(--fluent-text-tertiary);
}

.empty-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--fluent-text-secondary);
  gap: 8px;
  pointer-events: none;
  opacity: 0.6;
}

.empty-state svg {
  width: 48px;
  height: 48px;
}

.task-status-bar {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  min-height: 24px;
  color: var(--fluent-text-tertiary);
  font-size: 12px;
}

.task-context-menu {
  position: fixed;
  z-index: 10000;
  min-width: 180px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  padding: 4px;
  background: var(--fluent-bg-layer);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.26);
}

.task-context-menu button {
  display: block;
  width: 100%;
  border: 0;
  border-radius: 4px;
  padding: 7px 10px;
  background: transparent;
  color: var(--fluent-text-primary);
  text-align: left;
  cursor: pointer;
}

.task-context-menu button:hover {
  background: var(--fluent-control-fill-secondary);
}

.task-context-menu__separator {
  height: 1px;
  margin: 4px;
  background: var(--fluent-stroke-default);
}

@media (max-width: 720px) {
  .task-toolbar,
  .task-status-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .task-toolbar__filters,
  .task-toolbar__actions {
    width: 100%;
  }

  .task-search {
    width: 100%;
  }

  .task-table-frame {
    overflow-x: auto;
  }

  .task-table-header,
  .task-table-row {
    min-width: 820px;
  }
}

@keyframes task-progress-indeterminate {
  0% { transform: translateX(-120%); }
  100% {
    transform: translateX(280%);
  }
}
</style>
