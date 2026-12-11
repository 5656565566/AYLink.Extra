<template>
  <div class="page-container" @click="closeContextMenu()">
    <WorkspaceTabs
      :tabs="tabItems"
      :active-key="activeTabKey"
      @select="activateTab"
      @close="closeTab">
      <template #icon>
        <Folder20Regular class="workspace-tab__icon" aria-hidden="true" />
      </template>
    </WorkspaceTabs>

    <div class="toolbar">
      <div class="path-bar">
        <button
          class="path-back-button icon-button transparent"
          type="button"
          :disabled="!canGoUp || loading"
          :title="t('FilePage.GoUp', '返回上级')"
          :aria-label="t('FilePage.GoUp', '返回上级')"
          @click="goUp">
          <ArrowLeft20Regular aria-hidden="true" />
        </button>
        <div class="path-address" :title="activeTab ? currentPath : undefined" @click.self="beginPathEdit">
          <input
            v-if="pathEditing"
            ref="pathInput"
            v-model="pathDraft"
            class="path-input"
            type="text"
            :aria-label="t('FilePage.EditPath', '输入目录路径')"
            @keydown.enter.prevent="openTypedPath"
            @keydown.esc.prevent="pathEditing = false"
            @blur="pathEditing = false"
          />
          <nav
            v-else
            class="breadcrumbs"
            :aria-label="t('FilePage.CurrentDirectory', '当前目录')"
            @click.self="beginPathEdit">
            <template v-for="(crumb, index) in breadcrumbs" :key="crumb.path">
              <ChevronRight16Regular v-if="index" class="breadcrumb-separator" aria-hidden="true" />
              <button
                class="breadcrumb-button transparent"
                type="button"
                :disabled="!activeTab || loading"
                :aria-current="index === breadcrumbs.length - 1 ? 'page' : undefined"
                :aria-label="index === 0 ? t('FilePage.RootDirectory', '根目录') : undefined"
                @click.stop="navigateToPath(crumb.path)">
                {{ crumb.name }}
              </button>
            </template>
          </nav>
        </div>
        <div class="path-actions">
          <button
            v-if="!pathEditing"
            class="path-edit-button icon-button transparent"
            type="button"
            :disabled="!activeTab || loading"
            :title="t('FilePage.EditPath', '输入目录路径')"
            :aria-label="t('FilePage.EditPath', '输入目录路径')"
            @click="beginPathEdit">
            <Edit20Regular aria-hidden="true" />
          </button>
          <button
            class="icon-button transparent refresh-button"
            type="button"
            :disabled="!activeTab || loading"
            :title="t('Common.Refresh', '刷新')"
            :aria-label="t('Common.Refresh', '刷新')"
            @click="loadFiles">
            <ArrowClockwise20Regular :class="{ spinning: loading }" aria-hidden="true" />
          </button>
          <div ref="searchControl" class="search-control">
            <button
              ref="searchButton"
              class="search-button icon-button transparent"
              :class="{ 'is-active': searchExpanded || searchQuery.trim() }"
              type="button"
              :disabled="!activeTab"
              :title="t('FilePage.SearchDirectory', '搜索当前目录')"
              :aria-label="t('FilePage.SearchDirectory', '搜索当前目录')"
              :aria-expanded="searchExpanded"
              :aria-controls="searchExpanded ? 'file-search-panel' : undefined"
              @click.stop="toggleSearch">
              <Search20Regular aria-hidden="true" />
            </button>
            <div
              v-if="searchExpanded"
              id="file-search-panel"
              class="file-search"
              role="search"
              @click.stop
              @keydown.esc.prevent.stop="closeSearch(true)">
              <Search20Regular aria-hidden="true" />
              <input
                ref="searchInput"
                v-model="searchQuery"
                type="search"
                :placeholder="t('FilePage.SearchDirectory', '搜索当前目录')"
                :aria-label="t('FilePage.SearchDirectory', '搜索当前目录')"
              />
              <button
                v-if="searchQuery"
                class="search-clear icon-button transparent"
                type="button"
                :aria-label="t('FilePage.ClearSearch', '清除搜索')"
                @click="searchQuery = ''">
                <Dismiss16Regular aria-hidden="true" />
              </button>
            </div>
          </div>
          <button
            class="upload-button icon-button transparent"
            type="button"
            :disabled="!activeTab || uploading || loading"
            :title="t('FilePage.Upload', '上传')"
            :aria-label="t('FilePage.Upload', '上传')"
            aria-haspopup="menu"
            :aria-expanded="contextMenu.show && contextMenu.kind === 'upload'"
            :aria-controls="contextMenu.show && contextMenu.kind === 'upload' ? 'file-action-menu' : undefined"
            @click.stop="showMenu($event, null)"
            @keydown.down.prevent.stop="showMenu($event, null)">
            <ArrowUpload20Regular aria-hidden="true" />
          </button>
        </div>
      </div>
      <input ref="fileInput" class="file-upload-input" type="file" multiple @change="handleFilesSelected" />
      <input ref="folderInput" class="file-upload-input" type="file" multiple webkitdirectory @change="handleFolderSelected" />
    </div>

    <div class="content-area" :aria-busy="loading" @scroll="closeContextMenu()">
      <div v-if="loading && hasCurrentListing" class="refresh-indicator" role="status">
        <span class="sr-only">{{ t('Common.Refreshing', '刷新中...') }}</span>
      </div>
      <div v-if="loading && !hasCurrentListing" class="empty-state" role="status">
        <div class="spinner"></div>
        <p>{{ t('FilePage.LoadingFiles', '正在加载文件列表...') }}</p>
      </div>
      <div v-else-if="!activeTab" class="empty-state">
        <PlugDisconnected24Regular class="empty-state__icon" aria-hidden="true" />
        <p class="empty-state__title">{{ t('FilePage.NoDeviceSelected', '未选择设备') }}</p>
        <p>{{ t('FilePage.OpenFromHome', '请从首页选择一个设备打开文件管理') }}</p>
      </div>
      <div v-else-if="errorMessage" class="empty-state" role="alert">
        <ErrorCircle24Regular class="empty-state__icon" aria-hidden="true" />
        <p class="empty-state__title">{{ t('FilePage.ReadFailed', '无法读取当前目录') }}</p>
        <p>{{ errorMessage }}</p>
        <button class="retry-button" type="button" :disabled="loading" @click="loadFiles">
          <ArrowClockwise20Regular aria-hidden="true" />
          {{ t('FilePage.Retry', '重试') }}
        </button>
      </div>
      <div v-else-if="visibleEntries.length === 0" class="empty-state">
        <Search24Regular v-if="searchQuery.trim()" class="empty-state__icon" aria-hidden="true" />
        <FolderOpen24Regular v-else class="empty-state__icon" aria-hidden="true" />
        <p class="empty-state__title">
          {{ searchQuery.trim() ? t('FilePage.NoSearchResults', '没有匹配的文件') : t('FilePage.EmptyDirectory', '当前目录为空') }}
        </p>
        <button v-if="searchQuery.trim()" type="button" @click="searchQuery = ''">
          {{ t('FilePage.ClearSearch', '清除搜索') }}
        </button>
        <button v-else type="button" :disabled="uploading || loading" @click="triggerUploadFiles">
          <ArrowUpload20Regular aria-hidden="true" />
          {{ t('FilePage.UploadFiles', '上传文件') }}
        </button>
      </div>
      <FileEntryTable
        v-else
        v-model:sort-field="sortField"
        v-model:sort-direction="sortDirection"
        :entries="visibleEntries"
        :selected-entry="selectedEntry"
        :loading="loading"
        :menu-entry-name="contextMenu.show && contextMenu.kind === 'entry' ? contextMenu.entry?.Name ?? null : null"
        @select="selectEntry"
        @open="openEntry"
        @menu="onContextMenu"
      />
    </div>

    <div class="footer-bar">
      <span v-if="activeTab">
        {{ searchQuery.trim()
          ? t('FilePage.FilteredCount', '显示 {0} / {1} 个项目', visibleEntries.length, directoryEntries.length)
          : t('FilePage.ItemCount', '{0} 个项目', directoryEntries.length) }}
      </span>
      <span v-else>{{ t('FilePage.NoDeviceSelected', '未选择设备') }}</span>
      <span v-if="selectedEntry" class="selection-summary" :title="selectedEntry.Name">{{ selectedEntry.Name }}</span>
    </div>

    <Teleport to="body">
      <div
        v-if="contextMenu.show"
        id="file-action-menu"
        ref="menuElement"
        class="context-menu"
        role="menu"
        :aria-label="contextMenu.kind === 'upload' ? t('FilePage.Upload', '上传') : t('FilePage.MoreActions', '更多操作')"
        :style="{ left: contextMenu.x + 'px', top: contextMenu.y + 'px' }"
        @click.stop
        @keydown="onMenuKeydown">
        <button
          v-for="item in menuActions"
          :key="item.action"
          class="context-menu-item"
          :class="{ danger: item.action === 'delete' }"
          type="button"
          role="menuitem"
          tabindex="-1"
          @click="handleContextAction(item.action)">
          <component :is="item.icon" aria-hidden="true" />
          {{ item.label }}
        </button>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import FileEntryTable from '../features/files/components/FileEntryTable.vue';
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  ArrowClockwise20Regular, ArrowDownload20Regular, ArrowLeft20Regular, ArrowUpload20Regular,
  ChevronRight16Regular, Copy20Regular, Delete20Regular,
  Dismiss16Regular, Edit20Regular,
  ErrorCircle24Regular, Folder20Regular, FolderOpen24Regular,
  PlugDisconnected24Regular, Search20Regular, Search24Regular,
} from '@vicons/fluent';
import WorkspaceTabs from '../components/WorkspaceTabs.vue';
import { useFileManagerTabs } from '../features/files/useFileManagerTabs';
import type { FileEntry } from '../types/files';
import { apiFetch, readApiErrorMessage } from '../utils/api';
import { useI18n } from '../composables/useI18n';
import { useDialog } from '../services/dialog';
import { useNotification } from '../services/notification';
import { useTaskService } from '../services/tasks';
import { isAbortError } from '../lib/async/abort';
import { createLatestRequestController } from '../lib/async/latestRequest';
import { selectDownloadFile, triggerBlobDownload, triggerUrlDownload, writeClipboardText, type FileDownloadTarget } from '../lib/browser/operations';
import { formatBytes, readResponseBlobWithProgress, writeResponseFileWithProgress, type TransferProgress } from '../lib/http/transfer';
import { requestDevice, uploadDeviceFile } from '../features/deviceTransport/requests';
import { normalizeDeviceId, normalizeRemotePath } from '../lib/input/normalize';

const BLOB_DOWNLOAD_MAX_BYTES = 128 * 1024 * 1024;
type MenuAction = 'open' | 'download' | 'browser-download' | 'copy-path' | 'rename' | 'delete' | 'upload-files' | 'upload-folder';

defineOptions({ name: 'FileManagerView' });

const { t } = useI18n();
const dialogService = useDialog();
const notifications = useNotification();
const taskService = useTaskService();

const entries = ref<FileEntry[]>([]);
const loading = ref(false);
const uploading = ref(false);
const errorMessage = ref('');
const filesRequest = createLatestRequestController();
const selectedEntry = ref<FileEntry | null>(null);
const fileInput = ref<HTMLInputElement | null>(null);
const folderInput = ref<HTMLInputElement | null>(null);
const pathInput = ref<HTMLInputElement | null>(null);
const pathEditing = ref(false);
const pathDraft = ref('');
const searchQuery = ref('');
const sortField = ref<'name' | 'size'>('name');
const sortDirection = ref<'ascending' | 'descending'>('ascending');
const searchExpanded = ref(false);
const searchInput = ref<HTMLInputElement | null>(null);
const searchButton = ref<HTMLButtonElement | null>(null);
const searchControl = ref<HTMLElement | null>(null);
const loadedTabKey = ref('');
const loadedPath = ref('');
const menuElement = ref<HTMLElement | null>(null);
let menuTrigger: HTMLElement | null = null;
const contextMenu = ref({
  show: false,
  x: 0,
  y: 0,
  kind: 'entry' as 'entry' | 'upload',
  entry: null as FileEntry | null
});

const {
  activeTabKey,
  activeTab,
  currentPath,
  canGoUp,
  tabItems,
  normalizePath,
  joinRemotePath,
  parentPath,
  updateActiveTabPath,
  activateTab,
  closeTab,
} = useFileManagerTabs(
  () => t('FilePage.Title', '文件管理'),
  async () => loadFiles(),
);

const hasCurrentListing = computed(() => !!activeTab.value
  && loadedTabKey.value === activeTabKey.value
  && loadedPath.value === normalizePath(currentPath.value));
const directoryEntries = computed(() => hasCurrentListing.value
  ? entries.value.filter((entry) => entry.Name !== '.' && entry.Name !== '..')
  : []);
const visibleEntries = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase();
  return directoryEntries.value.filter((entry) => !query || entry.Name.toLocaleLowerCase().includes(query));
});
const breadcrumbs = computed(() => {
  const parts = normalizePath(currentPath.value).split('/').filter(Boolean);
  return [
    { name: '/', path: '/' },
    ...parts.map((name, index) => ({ name, path: `/${parts.slice(0, index + 1).join('/')}/` })),
  ];
});
const activeDeviceId = computed(() => activeTab.value?.deviceId ?? '');
const normalizedActiveDeviceId = computed(() => normalizeDeviceId(activeDeviceId.value));

const getEntryPath = (entry: FileEntry) => {
  const path = `${normalizePath(currentPath.value)}${entry.Name}`;
  return entry.IsDirectory ? normalizePath(path) : normalizeRemotePath(path);
};

const getResponseErrorMessage = async (response: Response, fallback: string) => {
  return readApiErrorMessage(response, fallback);
};

const canUseBlobDownload = (entry: FileEntry | null | undefined) => {
  return !!entry && !entry.IsDirectory && Number.isFinite(entry.Size) && entry.Size <= BLOB_DOWNLOAD_MAX_BYTES;
};

const loadFiles = async () => {
  closeContextMenu();
  const { requestId, signal } = filesRequest.begin();
  const tab = activeTab.value;
  const targetDeviceId = normalizeDeviceId(tab?.deviceId ?? '');
  if (!tab) {
    entries.value = [];
    selectedEntry.value = null;
    errorMessage.value = '';
    loading.value = false;
    loadedTabKey.value = '';
    filesRequest.finalize(requestId);
    return;
  }
  if (!targetDeviceId) {
    errorMessage.value = t('Common.InvalidDevice', '无效的设备标识');
    entries.value = [];
    loading.value = false;
    loadedTabKey.value = '';
    filesRequest.finalize(requestId);
    return;
  }

  loading.value = true;
  errorMessage.value = '';
  try {
    const response = await apiFetch(`/api/devices/${targetDeviceId}/files/list`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: normalizePath(tab.path) }),
      signal,
      timeoutMs: 15000,
    });
    if (!filesRequest.isLatest(requestId)) {
      return;
    }

    if (!response.ok) {
      errorMessage.value = await getResponseErrorMessage(response, t('FilePage.ReadFailed', '无法读取当前目录'));
      entries.value = [];
      return;
    }

    const payload = await response.json();
    if (!filesRequest.isLatest(requestId)) return;
    updateActiveTabPath(payload.path ?? tab.path);
    entries.value = Array.isArray(payload.items) ? payload.items : [];
    loadedTabKey.value = tab.key;
    loadedPath.value = normalizePath(payload.path ?? tab.path);
    selectedEntry.value = null;
  } catch (error) {
    if (filesRequest.isLatest(requestId) && !isAbortError(error)) {
      console.error('Failed to load files', error);
      errorMessage.value = t('FilePage.LoadFailed', '文件列表加载失败');
      entries.value = [];
    }
  } finally {
    if (filesRequest.isLatest(requestId)) {
      loading.value = false;
    }
    filesRequest.finalize(requestId);
  }
};

const openEntry = async (entry: FileEntry) => {
  if (!entry.IsDirectory || loading.value) return;

  await navigateToPath(joinRemotePath(currentPath.value, entry.Name));
};

const selectEntry = (entry: FileEntry) => {
  selectedEntry.value = entry;
};

const showMenu = async (event: MouseEvent | KeyboardEvent, entry: FileEntry | null) => {
  if (!activeTab.value || loading.value || (!entry && uploading.value)) return;
  closeSearch();
  if (event.type === 'click' && contextMenu.value.show && menuTrigger === event.currentTarget) {
    closeContextMenu(true);
    return;
  }
  if (entry) selectedEntry.value = entry;
  menuTrigger = event.currentTarget as HTMLElement;
  const bounds = menuTrigger.getBoundingClientRect();
  const atPointer = event.type === 'contextmenu' && event instanceof MouseEvent;
  contextMenu.value = {
    show: true,
    x: atPointer ? event.clientX : bounds.left,
    y: atPointer ? event.clientY : bounds.bottom + 4,
    kind: entry ? 'entry' : 'upload',
    entry
  };
  await nextTick();
  if (!contextMenu.value.show || !menuElement.value) return;
  const menuBounds = menuElement.value.getBoundingClientRect();
  contextMenu.value.x = Math.max(8, Math.min(contextMenu.value.x, window.innerWidth - menuBounds.width - 8));
  contextMenu.value.y = Math.max(8, Math.min(contextMenu.value.y, window.innerHeight - menuBounds.height - 8));
  // 等待菜单定位和渲染完成后再移动焦点。
  await nextTick();
  if (contextMenu.value.show) menuElement.value?.querySelector<HTMLButtonElement>('button')?.focus();
};

const onContextMenu = (event: MouseEvent | KeyboardEvent, entry: FileEntry) => showMenu(event, entry);

const closeContextMenu = (restoreFocus = false) => {
  if (!contextMenu.value.show) return;
  contextMenu.value.show = false;
  if (restoreFocus && menuTrigger?.isConnected) menuTrigger.focus();
};

const onMenuKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' || event.key === 'Tab') {
    if (event.key === 'Escape') event.preventDefault();
    event.stopPropagation();
    closeContextMenu(true);
    return;
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const items = Array.from(menuElement.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
  if (!items.length) return;
  const index = items.indexOf(document.activeElement as HTMLButtonElement);
  const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1
    : (index + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
  items[nextIndex]?.focus();
};

const menuActions = computed(() => {
  if (contextMenu.value.kind === 'upload') {
    return [
      { action: 'upload-files' as MenuAction, label: t('FilePage.UploadFiles', '上传文件'), icon: ArrowUpload20Regular },
      { action: 'upload-folder' as MenuAction, label: t('FilePage.UploadFolder', '上传文件夹'), icon: Folder20Regular },
    ];
  }
  const entry = contextMenu.value.entry;
  if (!entry) return [];
  const actions: { action: MenuAction; label: string; icon: typeof Folder20Regular }[] = [];
  if (entry.IsDirectory) actions.push({ action: 'open', label: t('FilePage.ActionOpen', '打开'), icon: Folder20Regular });
  if (canUseBlobDownload(entry)) actions.push({ action: 'download', label: t('FilePage.ActionDownload', '下载'), icon: ArrowDownload20Regular });
  if (!entry.IsDirectory) actions.push({ action: 'browser-download', label: t('FilePage.ActionBrowserDownload', '浏览器下载'), icon: ArrowDownload20Regular });
  actions.push(
    { action: 'copy-path', label: t('FilePage.ActionCopyPath', '复制路径'), icon: Copy20Regular },
    { action: 'rename', label: t('FilePage.ActionRename', '重命名'), icon: Edit20Regular },
    { action: 'delete', label: t('FilePage.ActionDelete', '删除'), icon: Delete20Regular },
  );
  return actions;
});

const downloadEntry = async (entry: FileEntry, target?: FileDownloadTarget) => {
  if (!target && !canUseBlobDownload(entry)) {
    await browserDownloadEntry(entry);
    return;
  }

  const targetDeviceId = normalizedActiveDeviceId.value;
  if (!targetDeviceId) {
    throw new Error(t('Common.InvalidDevice', '无效的设备标识'));
  }

  const fileName = entry.Name || 'download.bin';
  const title = t('FilePage.DownloadTitle', '下载文件');
  const preparingMessage = t('FilePage.DownloadPreparing', '准备下载 {0}', fileName);
  const controller = new AbortController();
  const task = taskService.start({
    title,
    description: preparingMessage,
    source: t('FilePage.Title', '文件管理'),
    isIndeterminate: true,
    isCancelable: true,
    cancelAction: () => controller.abort()
  });
  const toastId = notifications.showProgress({
    type: 'info',
    title,
    message: preparingMessage,
    isIndeterminate: true,
    isCancelable: true,
    onCancel: () => taskService.requestCancel(task)
  });

  try {
    const response = await requestDevice(`/api/devices/${targetDeviceId}/files/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: getEntryPath(entry) }),
      signal: controller.signal
    });
    if (!response.ok) {
      throw new Error(await getResponseErrorMessage(response, t('FilePage.DownloadFailed', '下载失败')));
    }

    const options = {
      signal: controller.signal,
      onProgress: (progress: TransferProgress) => {
        const message = progress.total
          ? t('FilePage.DownloadingBytes', '正在下载 {0} / {1}', formatBytes(progress.loaded), formatBytes(progress.total))
          : t('FilePage.DownloadingBytesUnknown', '正在下载 {0}', formatBytes(progress.loaded));
        taskService.update(task, {
          detail: message,
          progress: progress.progress ?? task.progress,
          isIndeterminate: progress.progress === null
        });
        notifications.update(toastId, {
          message,
          progress: progress.progress ?? 0,
          isIndeterminate: progress.progress === null
        });
      }
    };
    if (target) await writeResponseFileWithProgress(response, target, options);
    else {
      const blob = await readResponseBlobWithProgress(response, options);
      triggerBlobDownload(blob, fileName, 'download.bin');
    }
    const completedMessage = t('FilePage.DownloadComplete', '{0} 下载完成', fileName);
    taskService.complete(task, completedMessage);
    notifications.dismiss(toastId);
  } catch (error) {
    await target?.abort(error).catch((cleanupError: unknown) => console.warn('Failed to discard incomplete download', cleanupError));
    notifications.dismiss(toastId);
    if (isAbortError(error)) {
      const cancelledMessage = t('FilePage.DownloadCancelled', '下载已取消');
      taskService.cancel(task, cancelledMessage);
      notifications.show({
        type: 'warning',
        title,
        message: cancelledMessage
      });
      return;
    }

    taskService.fail(task, error instanceof Error ? error.message : t('FilePage.DownloadFailed', '下载失败'));
    throw error;
  }
};

const browserDownloadEntry = async (entry: FileEntry) => {
  const targetDeviceId = normalizedActiveDeviceId.value;
  if (!targetDeviceId) {
    throw new Error(t('Common.InvalidDevice', '无效的设备标识'));
  }

  const fileName = entry.Name || 'download.bin';
  let target: FileDownloadTarget | null;
  try { target = await selectDownloadFile(fileName, 'download.bin'); }
  catch (error) { if (isAbortError(error)) return; throw error; }
  if (target) { await downloadEntry(entry, target); return; }
  const response = await apiFetch(`/api/devices/${targetDeviceId}/files/download-ticket`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: getEntryPath(entry) })
  });
  if (!response.ok) {
    throw new Error(await getResponseErrorMessage(response, t('FilePage.DownloadFailed', '下载失败')));
  }

  const payload = await response.json() as { url?: string };
  if (!payload.url) {
    throw new Error(t('FilePage.DownloadFailed', '下载失败'));
  }

  triggerUrlDownload(payload.url, fileName, 'download.bin');
  notifications.show({
    type: 'success',
    title: t('FilePage.DownloadTitle', '下载文件'),
    message: t('FilePage.BrowserDownloadStarted', '已交给浏览器下载')
  });
};

const triggerUploadFiles = () => {
  if (!activeTab.value || uploading.value) {
    return;
  }

  fileInput.value?.click();
};

const triggerUploadFolder = () => {
  if (!activeTab.value || uploading.value) {
    return;
  }

  folderInput.value?.click();
};

const buildUploadUrl = (targetDeviceId: string, uploadDirectory: string, relativePath: string) => {
  const query = new URLSearchParams({
    path: normalizePath(uploadDirectory)
  });
  if (relativePath) {
    query.set('relativePath', relativePath);
  }
  return `/api/devices/${targetDeviceId}/files/upload?${query.toString()}`;
};

const uploadSelectedFiles = async (files: File[], preserveRelativePath: boolean) => {
  const targetDeviceId = normalizedActiveDeviceId.value;
  const uploadDirectory = currentPath.value;
  const uploadItems = files.filter((file) => file.size >= 0);
  if (!targetDeviceId || uploadItems.length === 0) {
    return;
  }

  uploading.value = true;
  const totalBytes = uploadItems.reduce((sum, file) => sum + file.size, 0);
  const title = uploadItems.length > 1
    ? t('FilePage.UploadFilesTitle', '上传文件')
    : t('FilePage.UploadFileTitle', '上传文件');
  const preparingMessage = uploadItems.length > 1
    ? t('FilePage.UploadPreparingMultiple', '准备上传 {0} 个文件', uploadItems.length)
    : t('FilePage.UploadPreparing', '准备上传 {0}', uploadItems[0]?.name ?? '');
  const controller = new AbortController();
  const task = taskService.start({
    title,
    description: preparingMessage,
    source: t('FilePage.Title', '文件管理'),
    isIndeterminate: true,
    isCancelable: true,
    cancelAction: () => controller.abort()
  });
  const toastId = notifications.showProgress({
    type: 'info',
    title,
    message: preparingMessage,
    isIndeterminate: true,
    isCancelable: true,
    onCancel: () => taskService.requestCancel(task)
  });

  let completedBytes = 0;
  try {
    for (let index = 0; index < uploadItems.length; index += 1) {
      const file = uploadItems[index];
      const relativePath = preserveRelativePath ? file.webkitRelativePath || file.name : '';
      const formData = new FormData();
      formData.append('file', file, file.name);

      const response = await uploadDeviceFile(buildUploadUrl(targetDeviceId, uploadDirectory, relativePath), formData, {
        signal: controller.signal,
        onProgress: (progress) => {
          const currentFileLoaded = progress.progress !== null
            ? file.size * progress.progress / 100
            : Math.min(progress.loaded, file.size);
          const uploadedBytes = Math.min(totalBytes, completedBytes + currentFileLoaded);
          const overallProgress = totalBytes > 0 ? uploadedBytes / totalBytes * 100 : progress.progress;
          const uploadComplete = progress.progress !== null && progress.progress >= 100;
          const prefix = uploadItems.length > 1
            ? t('FilePage.UploadingFileIndex', '正在上传 {0}/{1}: {2}', index + 1, uploadItems.length, file.name)
            : t('FilePage.UploadingFileName', '正在上传 {0}', file.name);
          const message = uploadComplete
            ? uploadItems.length > 1
              ? t('FilePage.UploadWritingDeviceIndex', '正在写入设备 {0}/{1}: {2}', index + 1, uploadItems.length, file.name)
              : t('FilePage.UploadWritingDevice', '上传完成，正在写入设备...')
            : progress.total
              ? `${prefix} ${formatBytes(progress.loaded)} / ${formatBytes(progress.total)}`
              : `${prefix} ${formatBytes(progress.loaded)}`;
          taskService.update(task, {
            detail: message,
            progress: overallProgress ?? task.progress,
            isIndeterminate: overallProgress === null || uploadComplete,
            isCancelable: !uploadComplete
          });
          notifications.update(toastId, {
            message,
            progress: overallProgress ?? 0,
            isIndeterminate: overallProgress === null || uploadComplete,
            isCancelable: !uploadComplete
          });
        }
      });
      if (!response.ok) {
        throw new Error(await getResponseErrorMessage(response, t('FilePage.UploadFailed', '上传失败')));
      }

      completedBytes += file.size;
    }

    const completedMessage = uploadItems.length > 1
      ? t('FilePage.UploadMultipleComplete', '{0} 个文件上传完成', uploadItems.length)
      : t('FilePage.UploadComplete', '{0} 上传完成', uploadItems[0]?.name ?? '');
    taskService.complete(task, completedMessage);
    notifications.dismiss(toastId);
    notifications.show({
      type: 'success',
      title,
      message: completedMessage
    });
    await loadFiles();
  } catch (error) {
    notifications.dismiss(toastId);
    if (isAbortError(error)) {
      const cancelledMessage = t('FilePage.UploadCancelled', '上传已取消');
      taskService.cancel(task, cancelledMessage);
      notifications.show({
        type: 'warning',
        title,
        message: cancelledMessage
      });
      return;
    }

    taskService.fail(task, error instanceof Error ? error.message : t('FilePage.UploadFailed', '上传失败'));
    throw error;
  } finally {
    uploading.value = false;
  }
};

const handleFilesSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (files.length === 0) {
    return;
  }

  try {
    await uploadSelectedFiles(files, false);
  } catch (error) {
    console.error('Failed to upload files', error);
    notifications.show({
      type: 'error',
      title: t('Common.OperationFailed', '操作失败'),
      message: error instanceof Error ? error.message : t('FilePage.UploadFailed', '上传失败')
    });
  }
};

const handleFolderSelected = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  input.value = '';
  if (files.length === 0) {
    return;
  }

  try {
    await uploadSelectedFiles(files, true);
  } catch (error) {
    console.error('Failed to upload folder', error);
    notifications.show({
      type: 'error',
      title: t('Common.OperationFailed', '操作失败'),
      message: error instanceof Error ? error.message : t('FilePage.UploadFailed', '上传失败')
    });
  }
};

const renameEntry = async (entry: FileEntry) => {
  const nextName = (await dialogService.prompt(
    t('FilePage.RenameTitle', '重命名'),
    t('FilePage.RenamePrompt', '请输入新名称'),
    entry.Name,
    t('FilePage.RenamePlaceholder', '请输入新名称'),
    t('Common.Save', '保存'),
    t('Common.Cancel', '取消')
  ))?.trim();
  if (!nextName || nextName === entry.Name) {
    return;
  }

  const targetDeviceId = normalizedActiveDeviceId.value;
  if (!targetDeviceId) {
    throw new Error(t('Common.InvalidDevice', '无效的设备标识'));
  }

  const response = await apiFetch(`/api/devices/${targetDeviceId}/files/rename`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: getEntryPath(entry),
      newName: nextName
    })
  });
  if (!response.ok) {
    throw new Error(await getResponseErrorMessage(response, t('FilePage.RenameFailed', '重命名失败')));
  }

  await loadFiles();
};

const deleteEntry = async (entry: FileEntry) => {
  const confirmed = await dialogService.confirm(
    t('FilePage.DeleteTitle', '删除项目'),
    t('FilePage.DeleteConfirm', '确认删除该项目？'),
    t('Common.Delete', '删除'),
    t('Common.Cancel', '取消')
  );
  if (!confirmed) {
    return;
  }

  const targetDeviceId = normalizedActiveDeviceId.value;
  if (!targetDeviceId) {
    throw new Error(t('Common.InvalidDevice', '无效的设备标识'));
  }

  const response = await apiFetch(`/api/devices/${targetDeviceId}/files/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: getEntryPath(entry) })
  });
  if (!response.ok) {
    throw new Error(await getResponseErrorMessage(response, t('FilePage.DeleteFailed', '删除失败')));
  }

  selectedEntry.value = null;
  await loadFiles();
};

const handleContextAction = async (action: MenuAction) => {
  const entry = contextMenu.value.entry;
  closeContextMenu(true);
  if (action === 'upload-files') { triggerUploadFiles(); return; }
  if (action === 'upload-folder') { triggerUploadFolder(); return; }
  if (!entry || !activeDeviceId.value) return;

  try {
    switch (action) {
      case 'open':
        await openEntry(entry);
        break;
      case 'copy-path':
        await writeClipboardText(getEntryPath(entry));
        break;
      case 'download':
        await downloadEntry(entry);
        break;
      case 'browser-download':
        await browserDownloadEntry(entry);
        break;
      case 'rename':
        await renameEntry(entry);
        break;
      case 'delete':
        await deleteEntry(entry);
        break;
    }
  } catch (error) {
    console.error('File action failed', error);
    notifications.show({
      type: 'error',
      title: t('Common.OperationFailed', '操作失败'),
      message: error instanceof Error ? error.message : t('Common.OperationFailed', '操作失败')
    });
  }
};

const navigateToPath = async (path: string) => {
  if (!activeTab.value || loading.value) return;
  updateActiveTabPath(normalizePath(path));
  await loadFiles();
};

const goUp = async () => {
  if (canGoUp.value) await navigateToPath(parentPath(currentPath.value));
};

const beginPathEdit = async () => {
  if (!activeTab.value || loading.value) return;
  closeSearch();
  pathDraft.value = currentPath.value;
  pathEditing.value = true;
  await nextTick();
  pathInput.value?.focus();
  pathInput.value?.select();
};

const openTypedPath = async () => {
  const path = pathDraft.value.trim();
  pathEditing.value = false;
  if (path) await navigateToPath(path);
};

const closeSearch = (restoreFocus = false) => {
  searchExpanded.value = false;
  if (restoreFocus) searchButton.value?.focus();
};

const toggleSearch = async () => {
  if (!activeTab.value) return;
  if (searchExpanded.value) {
    closeSearch();
    return;
  }
  closeContextMenu();
  searchExpanded.value = true;
  await nextTick();
  searchInput.value?.focus();
};

watch([activeTabKey, currentPath], () => {
  searchQuery.value = '';
  closeSearch();
  selectedEntry.value = null;
  pathEditing.value = false;
  closeContextMenu();
}, { flush: 'sync' });

watch(searchQuery, () => {
  selectedEntry.value = null;
  closeContextMenu();
});

const onDocumentClick = (event: Event) => {
  closeContextMenu();
  if (!(event.target instanceof Node) || !searchControl.value?.contains(event.target)) closeSearch();
};
onMounted(() => {
  document.addEventListener('click', onDocumentClick);
  window.addEventListener('resize', onDocumentClick);
});

onUnmounted(() => {
  filesRequest.dispose();
  document.removeEventListener('click', onDocumentClick);
  window.removeEventListener('resize', onDocumentClick);
});
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

.toolbar {
  display: flex;
  flex-direction: column;
  padding: 12px 20px;
  border-bottom: 1px solid var(--fluent-stroke-default);
  flex-shrink: 0;
}

.path-bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 40px;
  padding: 3px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  background: var(--fluent-control-fill-tertiary);
}

.path-back-button {
  margin-right: 4px;
}

.path-address::before {
  content: '';
  align-self: center;
  width: 1px;
  height: 20px;
  margin-right: 4px;
  flex-shrink: 0;
  background: var(--fluent-stroke-default);
}

.path-address {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  height: 32px;
}

.path-actions,
.search-control {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.path-actions {
  gap: 2px;
}

.breadcrumbs {
  display: flex;
  align-items: center;
  flex: 1;
  gap: 2px;
  min-width: 0;
  height: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}

.breadcrumb-button {
  display: block;
  flex-shrink: 0;
  max-width: 180px;
  padding: 5px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.breadcrumb-button[aria-current="page"] {
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.breadcrumb-separator {
  display: block;
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  color: var(--fluent-text-tertiary);
}

.path-input {
  flex: 1;
  width: 100%;
  min-width: 0;
  height: 32px;
}

.file-upload-input,
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.file-upload-input {
  display: none;
}

.icon-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  flex-shrink: 0;
}

button svg {
  display: block;
  width: 20px;
  height: 20px;
  flex-shrink: 0;
}

button .sort-arrow {
  width: 16px;
  height: 16px;
}

button:disabled {
  opacity: 0.45;
  cursor: default;
  transform: none;
}

button:focus-visible,
.file-row:focus-visible {
  outline: 2px solid var(--fluent-stroke-focus);
  outline-offset: -2px;
}

.search-button.is-active {
  color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-secondary);
}

.file-search {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 3;
  display: flex;
  align-items: center;
  gap: 8px;
  width: min(320px, 100%);
  min-width: 0;
  height: 40px;
  padding-left: 10px;
  border: 1px solid var(--fluent-stroke-default);
  border-bottom-color: var(--fluent-text-tertiary);
  border-radius: 4px;
  background: var(--fluent-bg-solid);
  box-shadow: 0 4px 12px rgb(0 0 0 / 12%);
}

.file-search:focus-within {
  border-bottom-color: var(--fluent-accent-default);
  box-shadow: inset 0 -1px 0 var(--fluent-accent-default), 0 4px 12px rgb(0 0 0 / 12%);
}

.file-search > svg {
  display: block;
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  color: var(--fluent-text-tertiary);
}

.file-search input {
  width: 100%;
  min-width: 0;
  height: 100%;
  border: 0;
  outline: 0;
  padding: 0 8px 0 0;
  background: transparent;
  color: var(--fluent-text-primary);
  font: inherit;
  font-size: 13px;
}

.file-search input::placeholder {
  color: var(--fluent-text-tertiary);
}

.file-search input::-webkit-search-cancel-button {
  display: none;
}

.content-area {
  flex: 1;
  min-height: 0;
  overflow: auto;
  position: relative;
}

.empty-state {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
  color: var(--fluent-text-secondary);
  gap: 12px;
  font-size: 13px;
  overflow-wrap: anywhere;
}

.empty-state__icon {
  width: 44px;
  height: 44px;
  color: var(--fluent-text-tertiary);
}

.empty-state__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2px solid var(--fluent-control-fill-secondary);
  border-top-color: var(--fluent-accent-default);
  border-radius: 50%;
}

.spinner,
.spinning {
  animation: spin 1s linear infinite;
}

.refresh-indicator {
  position: sticky;
  top: 0;
  height: 2px;
  margin-bottom: -2px;
  overflow: hidden;
  z-index: 2;
}

.refresh-indicator::after {
  content: '';
  display: block;
  width: 40%;
  height: 100%;
  background: var(--fluent-accent-default);
  animation: refresh 1.2s ease-in-out infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes refresh {
  from { transform: translateX(-100%); }
  to { transform: translateX(350%); }
}

.footer-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 20px;
  font-size: 12px;
  color: var(--fluent-text-secondary);
  border-top: 1px solid var(--fluent-stroke-default);
  background-color: var(--fluent-bg-layer);
  flex-shrink: 0;
}

.footer-bar > span:first-child {
  flex-shrink: 0;
}

.selection-summary {
  margin-left: auto;
  color: var(--fluent-text-tertiary);
}

.context-menu {
  position: fixed;
  z-index: 1000;
  width: 208px;
  max-width: calc(100vw - 16px);
  max-height: calc(100dvh - 16px);
  overflow-y: auto;
  padding: 4px;
  background-color: var(--fluent-bg-solid);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}

.context-menu-item {
  width: 100%;
  justify-content: flex-start;
  padding: 8px 10px;
  border: 0;
  background: transparent;
  font-size: 13px;
}

.context-menu-item.danger {
  margin-top: 4px;
  border-top: 1px solid var(--fluent-stroke-default);
  border-radius: 0 0 4px 4px;
  color: #ff8b82;
}

[data-theme="light"] .context-menu-item.danger {
  color: #b42318;
}

@media (max-width: 640px) {
  .toolbar {
    padding: 10px 12px;
  }

  .footer-bar {
    padding-left: 12px;
    padding-right: 12px;
    gap: 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .spinner,
  .spinning,
  .refresh-indicator::after {
    animation: none;
  }
}
</style>
