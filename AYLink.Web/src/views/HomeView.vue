<template>
  <div class="page-container">
    <div class="header">
      <div class="title-bar">
        <div class="group-select">
          <span class="label">{{ t('HomeView.DeviceGroup', '设备分组') }}</span>
          <FluentDropdown
            :model-value="selectedGroupId"
            :options="groupDropdownOptions"
            searchable
            width="180px"
            :search-placeholder="t('HomeView.GroupSearchPlaceholder', '搜索分组名称')"
            :empty-text="availableGroups.length === 0 ? t('Settings.EmptyDeviceGroups', '暂无设备分组') : t('HomeView.NoGroupsMatched', '没有匹配的分组')"
            @open="prepareGroupDropdown"
            @update:model-value="selectGroup(Number($event))" />
        </div>
        <div class="actions">
          <button v-if="canManageDevices" class="transparent" @click="openAddDeviceDialog">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 3V13M3 8H13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
            {{ t('HomeView.AddDevice', '添加设备') }}
          </button>
          
          <div class="dropdown-container">
            <button class="transparent" @click.stop="toggleMoreActionsMenu">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 8C3.5 8.55228 3.05228 9 2.5 9C1.94772 9 1.5 8.55228 1.5 8C1.5 7.44772 1.94772 7 2.5 7C3.05228 7 3.5 7.44772 3.5 8ZM9 8C9 8.55228 8.55228 9 8 9C7.44772 9 7 8.55228 7 8C7 7.44772 7.44772 7 8 7C8.55228 7 9 7.44772 9 8ZM14.5 8C14.5 8.55228 14.0523 9 13.5 9C12.9477 9 12.5 8.55228 12.5 8C12.5 7.44772 12.9477 7 13.5 7C14.0523 7 14.5 7.44772 14.5 8Z" fill="currentColor"/></svg>
              {{ t('HomeView.MoreActions', '更多操作') }}
            </button>
            <div v-if="showMoreActionsMenu" class="dropdown-menu">
              <button class="dropdown-item" @click.stop="handleRefreshDevices">
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M13.6498 2.3502C12.193 0.893427 10.2037 0 8 0C3.58172 0 0 3.58172 0 8C0 12.4183 3.58172 16 8 16C11.7346 16 14.8735 13.4475 15.7335 10H13.6393C12.8631 12.3514 10.6309 14 8 14C4.68629 14 2 11.3137 2 8C2 4.68629 4.68629 2 8 2C9.65685 2 11.1569 2.67157 12.2355 3.76446L9 7H16V0L13.6498 2.3502Z" fill="currentColor" stroke-width="0.5"/>
                </svg>
                {{ t('HomeView.RefreshDevices', '刷新设备') }}
              </button>
              <button class="dropdown-item" @click.stop="toggleDeviceViewMode">
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M2.5 3H13.5M2.5 8H13.5M2.5 13H13.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  <path d="M3 3H6V6H3V3ZM10 3H13V6H10V3ZM3 10H6V13H3V10ZM10 10H13V13H10V10Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
                </svg>
                {{ isPreviewMode ? t('HomeView.ListView', '列表视图') : t('HomeView.PreviewView', '预览视图') }}
              </button>
              <button
                v-if="canManageDevices"
                class="dropdown-item danger"
                :disabled="selectedDeviceCount === 0"
                @click.stop="deleteSelectedDevices"
              >
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M5.5 3.5V2.5C5.5 1.94772 5.94772 1.5 6.5 1.5H9.5C10.0523 1.5 10.5 1.94772 10.5 2.5V3.5M3 3.5H13M4 3.5V12.5C4 13.3284 4.67157 14 5.5 14H10.5C11.3284 14 12 13.3284 12 12.5V3.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                {{ t('HomeView.DeleteSelectedDevices', '删除设备') }}<template v-if="selectedDeviceCount > 0"> ({{ selectedDeviceCount }})</template>
              </button>
              <button class="dropdown-item" disabled>
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M8 2V5M8 11V14M11 8H14M2 8H5M5.5 5.5L4 4M10.5 10.5L12 12M10.5 5.5L12 4M5.5 10.5L4 12" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                </svg>
                {{ t('HomeView.SyncControl', '同步控制') }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <div class="content-area">
      <div v-if="!isPreviewMode" class="list-header">
        <div class="col-info">{{ t('HomeView.DeviceInfo', '设备信息') }}</div>
        <div class="col-group">{{ t('HomeView.DeviceGroup', '分组') }}</div>
        <div class="col-conn">{{ t('HomeView.ConnectionType', '连接方式') }}</div>
        <div class="col-actions">{{ t('HomeView.Actions', '操作') }}</div>
      </div>

      <div v-if="loading" class="empty-state">
        <div class="spinner"></div>
        <p>{{ t('HomeView.LoadingDevices', '正在加载设备列表...') }}</p>
      </div>
      <div v-else-if="visibleDevices.length === 0" class="empty-state">
        <p>{{ t('HomeView.NoDevices', '没有可用的设备，请点击「添加设备」按钮') }}</p>
      </div>
      <div v-else-if="!isPreviewMode" class="list-body">
        <div
          v-for="device in visibleDevices"
          :key="device.Id"
          class="list-row"
          :class="{ 'list-row--selected': isDeviceSelected(device.Id) }"
          @click="toggleDeviceSelection(device.Id)"
        >
          <div class="col-info">
            <div class="device-name">{{ device.Name || device.Serial || t('Devices.UnknownDevice', '未知设备') }}</div>
            <div class="device-ip">{{ device.IpAddress ? `${device.IpAddress}:${device.Port}` : device.Serial }}</div>
          </div>
          <div class="col-group">
            <span class="device-group-text">{{ formatDeviceGroups(device) }}</span>
          </div>
          <div class="col-conn">
            <div class="connection-badge">
              <PlugConnected20Regular v-if="getStoredDeviceTransport(device) === 'usb'" class="connection-icon" />
              <Desktop20Regular v-else-if="getStoredDeviceTransport(device) === 'emulator'" class="connection-icon" />
              <Wifi120Regular v-else class="connection-icon" />
              <span v-if="getStoredDeviceTransport(device) === 'usb'">{{ t('HomeView.USB', 'USB') }}</span>
              <span v-else-if="getStoredDeviceTransport(device) === 'emulator'">{{ t('HomeView.Emulator', '模拟器') }}</span>
              <span v-else>{{ t('HomeView.WiFi', 'WiFi') }}</span>
            </div>
          </div>
          <div class="col-actions">
            <button v-if="canControlDevices" class="icon-btn" :title="t('HomeView.StartCast', '启动投屏')" @click.stop="openScreencast(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 3.5L12.5 8L4.5 12.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button v-if="canAccessFiles" class="icon-btn" :title="t('FilePage.Title', '文件管理')" @click.stop="openFileManager(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 3.5C2 2.67157 2.67157 2 3.5 2H6.5L8 4H12.5C13.3284 4 14 4.67157 14 5.5V12.5C14 13.3284 13.3284 14 12.5 14H3.5C2.67157 14 2 13.3284 2 12.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button v-if="canControlDevices" class="icon-btn" :title="t('AppPage.Title', '应用管理')" @click.stop="openAppManager(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 4.5H13M6 8H13M6 11.5H13M3 4.5H3.01M3 8H3.01M3 11.5H3.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <div v-if="canControlDevices || canAccessTerminal || canManageDevices" class="dropdown-container">
              <button class="icon-btn" :title="t('HomeView.MoreActions', '更多操作')" @click.stop="toggleMenu(device.Id)">
                <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3.5 8C3.5 8.55228 3.05228 9 2.5 9C1.94772 9 1.5 8.55228 1.5 8C1.5 7.44772 1.94772 7 2.5 7C3.05228 7 3.5 7.44772 3.5 8ZM9 8C9 8.55228 8.55228 9 8 9C7.44772 9 7 8.55228 7 8C7 7.44772 7.44772 7 8 7C8.55228 7 9 7.44772 9 8ZM14.5 8C14.5 8.55228 14.0523 9 13.5 9C12.9477 9 12.5 8.55228 12.5 8C12.5 7.44772 12.9477 7 13.5 7C14.0523 7 14.5 7.44772 14.5 8Z" fill="currentColor"/></svg>
              </button>
              <div v-if="activeMenuDeviceId === device.Id" class="dropdown-menu">
                <button v-if="canControlDevices" class="dropdown-item" @click.stop="openNewDisplayScreencast(device)">{{ t('HomeView.NewDisplay', '新建显示') }}</button>
                <button v-if="canAccessTerminal" class="dropdown-item" @click.stop="openTerminal(device)">{{ t('HomeView.OpenTerminal', '打开终端') }}</button>
                <button v-if="canManageDevices" class="dropdown-item" @click.stop="openDeviceSettings(device)">{{ t('DeviceSettings.Title', '设备设置') }}</button>
                <button v-if="canManageDevices" class="dropdown-item" @click.stop="openRenameDialog(device)">{{ t('HomeView.RenameDevice', '重命名设备') }}</button>
                <button v-if="canControlDevices" class="dropdown-item" @click.stop="showEncoderList(device)">{{ t('HomeView.EncoderList', '编码器列表') }}</button>
                <div v-if="canManageDevices" class="dropdown-divider"></div>
                <button v-if="canManageDevices" class="dropdown-item danger" @click.stop="deleteDevice(device.Id)">
                  <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M5.5 3.5V2.5C5.5 1.94772 5.94772 1.5 6.5 1.5H9.5C10.0523 1.5 10.5 1.94772 10.5 2.5V3.5M3 3.5H13M4 3.5V12.5C4 13.3284 4.67157 14 5.5 14H10.5C11.3284 14 12 13.3284 12 12.5V3.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  {{ t('HomeView.DeleteDevices', '删除设备') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div v-else class="preview-grid">
        <article v-for="device in visibleDevices" :key="device.Id" class="preview-card" :class="{ 'preview-card--landscape': landscapeDevices[device.Id] }">
          <div class="preview-heading">
            <div class="preview-meta">
              <span
                class="preview-device-info"
                tabindex="0"
                :title="device.IpAddress ? `${device.IpAddress}:${device.Port}` : device.Serial || undefined"
                :aria-label="device.IpAddress ? `${device.IpAddress}:${device.Port}` : device.Serial || undefined"
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.4" />
                  <path d="M8 7.5a2 2 0 0 1 4 .3c0 1.5-2 1.5-2 3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" />
                  <circle cx="10" cy="13.5" r=".8" fill="currentColor" />
                </svg>
              </span>
              <div class="preview-meta__title" :title="device.Name || device.Serial || undefined">{{ device.Name || device.Serial || t('Devices.UnknownDevice', '未知设备') }}</div>
            </div>
            <span class="preview-status" :class="{ 'preview-status--online': String(device.Status || '').toLowerCase() === 'online' }" :title="String(device.Status || '')"></span>
          </div>
          <button
            class="preview-screen-button"
            :class="{ 'preview-screen-button--offline': String(device.Status || '').toLowerCase() !== 'online' }"
            :title="t('HomeView.StartCast', '启动投屏')"
            :disabled="!canControlDevices || String(device.Status || '').toLowerCase() !== 'online'"
            @click="openScreencast(device)"
          >
            <div class="preview-screen" :style="{ aspectRatio: previewRatios[device.Id] || '9 / 16' }">
              <img
                v-if="getDevicePreviewUrl(device.Id)"
                class="preview-image"
                :src="getDevicePreviewUrl(device.Id)"
                @load="updatePreviewOrientation(device.Id, $event)"
                :alt="device.Name || device.Serial || t('Devices.UnknownDevice', '未知设备')"
              />
              <div v-else class="preview-placeholder">
                <div v-if="isDevicePreviewLoading(device.Id)" class="spinner preview-spinner"></div>
                <span v-else>{{ String(device.Status || '').toLowerCase() === 'online' ? t('HomeView.NoPreview', '暂无预览') : t('HomeView.DeviceOffline', '设备离线') }}</span>
              </div>
              <div class="preview-play-overlay" aria-hidden="true">
                <div class="preview-play-icon">
                  <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 11V29L29 20L14 11Z" fill="currentColor"/>
                  </svg>
                </div>
              </div>
            </div>
          </button>

          <div class="preview-actions">
            <span class="preview-meta__group" :title="formatDeviceGroups(device)">{{ formatDeviceGroups(device) === t('HomeView.AllDevices', '全部设备') ? '' : formatDeviceGroups(device) }}</span>
            <button v-if="canAccessFiles" class="preview-action-btn" @click.stop="openFileManager(device)">
              {{ t('Common.Files', '文件') }}
            </button>
            <button v-if="canControlDevices" class="preview-action-btn" @click.stop="openAppManager(device)">
              {{ t('Common.Apps', '应用') }}
            </button>
            <div v-if="canControlDevices || canAccessTerminal || canManageDevices" class="dropdown-container preview-more">
              <button class="preview-action-btn preview-more-trigger" :aria-label="t('HomeView.MoreActions', '更多操作')" :aria-expanded="activeMenuDeviceId === device.Id" @click.stop="openPreviewMenu(device.Id, $event)">
                <span aria-hidden="true">···</span>
              </button>
              <Teleport to="body">
              <div v-if="activeMenuDeviceId === device.Id" class="dropdown-container dropdown-menu preview-dropdown-menu" :style="previewMenuStyle" @click="activeMenuDeviceId = null">
                <button v-if="canControlDevices" class="dropdown-item" @click.stop="openNewDisplayScreencast(device)">{{ t('HomeView.NewDisplay', '新建显示') }}</button>
                <button v-if="canAccessTerminal" class="dropdown-item" @click.stop="openTerminal(device)">{{ t('HomeView.OpenTerminal', '打开终端') }}</button>
                <button v-if="canManageDevices" class="dropdown-item" @click.stop="openDeviceSettings(device)">{{ t('DeviceSettings.Title', '设备设置') }}</button>
                <button v-if="canManageDevices" class="dropdown-item" @click.stop="openRenameDialog(device)">{{ t('HomeView.RenameDevice', '重命名设备') }}</button>
                <button v-if="canControlDevices" class="dropdown-item" @click.stop="showEncoderList(device)">{{ t('HomeView.EncoderList', '编码器列表') }}</button>
                <div v-if="canManageDevices" class="dropdown-divider"></div>
                <button v-if="canManageDevices" class="dropdown-item danger" @click.stop="deleteDevice(device.Id)">
                  {{ t('HomeView.DeleteDevices', '删除设备') }}
                </button>
              </div>
              </Teleport>
            </div>
          </div>
        </article>
      </div>
    </div>

    <!-- 编码器列表弹窗 -->
    <DialogOverlay v-if="showEncodersDialog" class="dialog-overlay" @click.self="closeEncodersDialog">
      <div class="dialog encoders-dialog">
        <div class="dialog-header">
          <h3 class="dialog-title">{{ t('HomeView.EncoderList', '编码器列表') }} - {{ encodersDeviceName }}</h3>
        </div>
        <div class="dialog-content">
          <div v-if="fetchingEncoders" class="empty-state-dialog">
            <div class="spinner"></div>
            <p>{{ t('HomeView.LoadingEncoders', '正在获取编码器...') }}</p>
          </div>
          <div v-else class="encoders-list">
            <input
              v-if="deviceEncoders.length > 0"
              type="search"
              class="fluent-input encoder-search"
              v-model="encoderSearchKeyword"
              :placeholder="t('HomeView.SearchEncoders', '搜索编码器')"
            />
            <div v-if="deviceEncoders.length === 0" class="no-encoders">{{ t('HomeView.NoEncoders', '未找到可用的编码器') }}</div>
            <div v-else-if="filteredDeviceEncoders.length === 0" class="no-encoders">{{ t('HomeView.NoMatchedEncoders', '没有匹配的编码器') }}</div>
            <div v-else class="encoder-results">
              <button
                type="button"
                class="encoder-item"
                v-for="(encoder, index) in filteredDeviceEncoders"
                :key="`${encoder}-${index}`"
                @click="selectEncoder(encoder)"
              >
                {{ encoder }}
              </button>
            </div>
          </div>
        </div>
        <div class="dialog-footer-grid" style="grid-template-columns: 1fr;">
          <button class="primary" @click="closeEncodersDialog">{{ t('Common.Close', '关闭') }}</button>
        </div>
      </div>
    </DialogOverlay>

    <DialogOverlay v-if="showEncoderTargetDialog" class="dialog-overlay encoder-target-overlay" @click.self="closeEncoderTargetDialog">
      <div class="dialog encoder-target-dialog">
        <div class="dialog-header">
          <h3 class="dialog-title">{{ t('HomeView.ApplyEncoder', '应用编码器') }}</h3>
        </div>
        <div class="dialog-content">
          <div class="encoder-target-name">{{ selectedEncoder }}</div>
        </div>
        <div class="dialog-footer-grid encoder-target-actions">
          <button class="secondary" :disabled="applyingEncoder" @click="closeEncoderTargetDialog">{{ t('Common.Cancel', '取消') }}</button>
          <button class="secondary" :disabled="applyingEncoder" @click="applySelectedEncoder('audio')">{{ t('HomeView.ApplyAudioEncoder', '应用到音频') }}</button>
          <button class="primary" :disabled="applyingEncoder" @click="applySelectedEncoder('video')">{{ t('HomeView.ApplyVideoEncoder', '应用到视频') }}</button>
        </div>
      </div>
    </DialogOverlay>

    <!-- 添加设备弹窗 -->
    <AddDeviceDialog
      v-if="showAddDialog"
      :devices="devices"
      @close="showAddDialog = false"
      @added="fetchDevices"
    />

    <DialogOverlay v-if="showRenameDialog" class="dialog-overlay" @click.self="closeRenameDialog">
      <div class="dialog">
        <div class="dialog-header">
          <h3 class="dialog-title">{{ t('HomeView.RenameDevice', '重命名设备') }}</h3>
        </div>
        <div class="dialog-content">
          <p class="dialog-subtitle">{{ t('HomeView.RenameDeviceSubtitle', '为设备设置一个更容易识别的名称') }}</p>
          <div class="form-group">
            <input type="text" v-model="renameDeviceName" :placeholder="t('Devices.NameRequired', '请输入设备名称')" @keyup.enter="submitRenameDevice" />
          </div>
          <div v-if="renameError" class="error-msg">{{ renameError }}</div>
        </div>
        <div class="dialog-footer-grid">
          <button class="primary" @click="submitRenameDevice" :disabled="renaming">
            {{ renaming ? t('Settings.Saving', '保存中...') : t('Common.Save', '保存') }}
          </button>
          <button class="transparent" @click="closeRenameDialog">{{ t('Common.Cancel', '取消') }}</button>
        </div>
      </div>
    </DialogOverlay>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import AddDeviceDialog from '../features/home/components/AddDeviceDialog.vue';
import DialogOverlay from '../components/DialogOverlay.vue';
import {
  Desktop20Regular,
  PlugConnected20Regular,
  Wifi120Regular,
} from '@vicons/fluent';
import FluentDropdown from '../components/FluentDropdown.vue';
import { useHomeDevices } from '../features/home/useHomeDevices';

defineOptions({ name: 'HomeView' });

const {
  t,
  devices,
  fetchDevices,
  isPreviewMode,
  visibleDevices,
  selectedDeviceCount,
  loading,
  showAddDialog,
  showMoreActionsMenu,
  renaming,
  renameError,
  showRenameDialog,
  renameDeviceName,
  showEncodersDialog,
  showEncoderTargetDialog,
  fetchingEncoders,
  applyingEncoder,
  deviceEncoders,
  filteredDeviceEncoders,
  encoderSearchKeyword,
  encodersDeviceName,
  selectedEncoder,
  activeMenuDeviceId,
  selectedGroupId,
  groupDropdownOptions,
  availableGroups,
  canManageDevices,
  canControlDevices,
  canAccessFiles,
  canAccessTerminal,
  formatDeviceGroups,
  prepareGroupDropdown,
  selectGroup,
  isDeviceSelected,
  toggleDeviceSelection,
  getDevicePreviewUrl,
  isDevicePreviewLoading,
  toggleMenu,
  toggleMoreActionsMenu,
  toggleDeviceViewMode,
  handleRefreshDevices,
  deleteSelectedDevices,
  openAddDeviceDialog,
  getStoredDeviceTransport,
  deleteDevice,
  openRenameDialog,
  closeRenameDialog,
  submitRenameDevice,
  openScreencast,
  openNewDisplayScreencast,
  openTerminal,
  openFileManager,
  openAppManager,
  showEncoderList,
  closeEncodersDialog,
  selectEncoder,
  closeEncoderTargetDialog,
  applySelectedEncoder,
  openDeviceSettings
} = useHomeDevices();

const landscapeDevices = ref<Record<string, boolean>>({});
const previewRatios = ref<Record<string, string>>({});
const previewMenuStyle = ref<Record<string, string>>({});
const updatePreviewOrientation = (id: number | string, event: Event) => {
  const image = event.target as HTMLImageElement;
  landscapeDevices.value[id] = image.naturalWidth > image.naturalHeight;
  if (image.naturalWidth && image.naturalHeight) {
    previewRatios.value[id] = `${image.naturalWidth} / ${image.naturalHeight}`;
  }
};
const openPreviewMenu = (id: number, event: MouseEvent) => {
  const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const below = window.innerHeight - bounds.bottom;
  previewMenuStyle.value = {
    left: `${Math.max(8, Math.min(bounds.right - 180, window.innerWidth - 188))}px`,
    ...(below >= 280 || below >= bounds.top
      ? { top: `${bounds.bottom + 6}px`, maxHeight: `${Math.max(80, below - 14)}px` }
      : { bottom: `${window.innerHeight - bounds.top + 6}px`, maxHeight: `${Math.max(80, bounds.top - 14)}px` })
  };
  toggleMenu(id);
};
const dismissPreviewMenu = (event?: Event) => {
  if (event?.type === 'scroll' && (event.target as Element | null)?.closest?.('.preview-dropdown-menu')) return;
  if (isPreviewMode.value && (!event || event.type !== 'keydown' || (event as KeyboardEvent).key === 'Escape')) {
    activeMenuDeviceId.value = null;
  }
};
onMounted(() => {
  document.addEventListener('keydown', dismissPreviewMenu);
  window.addEventListener('resize', dismissPreviewMenu);
  document.addEventListener('scroll', dismissPreviewMenu, true);
});
onUnmounted(() => {
  document.removeEventListener('keydown', dismissPreviewMenu);
  window.removeEventListener('resize', dismissPreviewMenu);
  document.removeEventListener('scroll', dismissPreviewMenu, true);
});
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.header {
  padding: 16px 24px;
}

.title-bar {
  display: flex;
  align-items: center;
  gap: 24px;
}

.group-select {
  display: flex;
  align-items: center;
  gap: 12px;
  position: relative;
}

.label {
  font-weight: 600;
  font-size: 14px;
}

.actions {
  display: flex;
  gap: 8px;
}

.content-area {
  container-type: inline-size;
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;
  color: var(--fluent-text-secondary);
  font-size: 14px;
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--fluent-control-fill-secondary);
  border-top-color: var(--fluent-accent-default);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 列表样式 */
.list-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px 150px 180px;
  padding: 12px 24px;
  font-weight: 600;
  font-size: 14px;
  color: var(--fluent-text-primary);
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.list-body {
  flex: 1;
  overflow-y: auto;
}

.preview-grid {
  flex: 1;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr));
  grid-auto-flow: row;
  gap: 16px;
  padding: 20px 24px 28px;
  align-content: start;
}

.preview-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 0;
  padding: 0;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  background: var(--fluent-bg-layer);
}

.preview-card--landscape {
  grid-column: span 2;
}

.preview-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
}

.preview-heading .preview-meta {
  flex: 1;
  flex-direction: row;
  align-items: center;
  gap: 6px;
}

.preview-device-info {
  display: inline-flex;
  flex-shrink: 0;
  color: var(--fluent-text-secondary);
  cursor: help;
}

.preview-device-info svg {
  width: 18px;
  height: 18px;
}

.preview-status {
  width: 7px;
  height: 7px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--fluent-text-tertiary);
}

.preview-status--online {
  background: var(--fluent-status-success);
}

.preview-screen-button {
  border: none;
  padding: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
  width: 100%;
  border-radius: 0;
  min-width: 0;
  transform: none;
}

.preview-screen {
  position: relative;
  width: 100%;
  border-radius: 0;
  overflow: hidden;
  background: #0b0b0d;
}

.preview-screen-button:hover .preview-play-icon {
  transform: scale(1.05);
}

.preview-screen-button--offline {
  cursor: not-allowed;
}

.preview-screen-button--offline .preview-screen {
  opacity: 0.7;
}

.preview-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.preview-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #000;
}

.preview-spinner {
  margin-bottom: 0;
}

.preview-play-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  background: rgba(0, 0, 0, 0.16);
  transition: opacity 0.15s ease;
}

.preview-screen-button:not(:disabled):hover .preview-play-overlay,
.preview-screen-button:focus-visible .preview-play-overlay {
  opacity: 1;
}

.preview-play-icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.7);
  transition: transform 0.2s ease, background-color 0.2s ease;
}

.preview-play-icon svg {
  width: 36px;
  height: 36px;
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.24));
}

.preview-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.preview-meta__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-meta__subtitle,
.preview-meta__group {
  font-size: 12px;
  color: var(--fluent-text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px;
}

.preview-actions .preview-meta__group {
  flex: 1;
  min-width: 0;
}

.preview-action-btn {
  min-height: 30px;
  padding: 4px 10px;
  border-radius: 4px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--fluent-text-primary);
  font-size: 13px;
  font-weight: 400;
  transition: background-color 0.2s ease, transform 0.2s ease;
}

.preview-action-btn:hover {
  background: var(--fluent-control-fill-secondary);
}

.preview-action-btn:active {
  transform: scale(0.98);
}

.preview-more {
  flex-shrink: 0;
}

.preview-more .preview-action-btn {
  min-width: 30px;
}

.dropdown-menu.preview-dropdown-menu {
  position: fixed;
  right: auto;
  top: auto;
  min-width: 180px;
  width: 180px;
  overflow-y: auto;
  z-index: 1000;
}

@container (max-width: 520px) {
  .preview-card--landscape { grid-column: span 1; }
}

.list-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 220px 150px 180px;
  padding: 16px 24px;
  align-items: center;
  position: relative;
  cursor: pointer;
  transition: background-color 0.2s ease;
}

.list-row:hover {
  background-color: var(--fluent-control-fill-secondary);
}

.list-row--selected {
  background: rgba(255, 255, 255, 0.04);
}

.list-row--selected::before {
  content: '';
  position: absolute;
  left: 8px;
  top: 14px;
  bottom: 14px;
  width: 3px;
  border-radius: 999px;
  background: var(--fluent-accent-default);
}

.col-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.device-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.device-ip {
  font-size: 12px;
  color: var(--fluent-text-secondary);
}

.col-group {
  display: flex;
  align-items: center;
  min-width: 0;
}

.device-group-text {
  font-size: 13px;
  color: var(--fluent-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.col-conn {
  display: flex;
  align-items: center;
  justify-content: center;
}

.list-header .col-conn {
  text-align: center;
  display: block;
}

.connection-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--fluent-text-primary);
}

.connection-icon {
  width: 16px;
  height: 16px;
  color: var(--fluent-text-primary);
}

.col-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  position: relative;
}

.list-header .col-actions {
  display: block;
  text-align: right;
}

.icon-btn {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--fluent-control-fill-default);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  color: var(--fluent-text-primary);
  padding: 0;
  transition: all 0.2s ease;
}

.icon-btn svg {
  width: 16px;
  height: 16px;
}

.icon-btn:hover {
  background: var(--fluent-control-fill-secondary);
}

.icon-btn:active {
  background: var(--fluent-control-fill-tertiary);
  transform: scale(0.96);
}

/* 下拉菜单 */
.dropdown-container {
  position: relative;
  display: inline-flex;
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 4px;
  background-color: var(--fluent-bg-layer);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  padding: 8px;
  min-width: 140px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.4);
  z-index: 100;
  display: flex;
  flex-direction: column;
}

.actions .dropdown-menu {
  left: 0;
  right: auto;
  min-width: 160px;
}

.dropdown-item {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  background: transparent;
  color: var(--fluent-text-primary);
  font-size: 14px;
  text-align: left;
  border-radius: 4px;
  cursor: pointer;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.col-actions .dropdown-item {
  justify-content: center;
  text-align: center;
}

.dropdown-item:hover:not(:disabled) {
  background-color: var(--fluent-control-fill-secondary);
}

.dropdown-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dropdown-item.danger {
  color: var(--fluent-status-danger);
}

.dropdown-item.danger:hover:not(:disabled) {
  background-color: rgba(255, 153, 164, 0.1);
}

.dropdown-divider {
  height: 1px;
  background-color: var(--fluent-stroke-default);
  margin: 4px 0;
}

.item-icon {
  width: 16px;
  height: 16px;
}

/* 对话框 */
.dialog-overlay {
  background-color: var(--fluent-overlay-subtle);
  z-index: 1000;
  animation: fadeIn 0.2s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.dialog {
  background-color: var(--fluent-bg-layer);
  border: 1px solid var(--fluent-stroke-secondary);
  border-radius: 8px;
  width: 400px;
  max-width: 90vw;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
  animation: slideUp 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  display: flex;
  flex-direction: column;
}

@keyframes slideUp {
  from { opacity: 0; transform: scale(0.95) translateY(10px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.dialog-header {
  padding: 16px 24px;
}

.dialog-title {
  font-size: 20px;
  font-weight: 600;
  margin: 0;
}

.dialog-subtitle {
  font-size: 14px;
  margin-top: 0;
  margin-bottom: 16px;
  color: var(--fluent-text-primary);
}

.dialog-content {
  padding: 0 24px 24px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.form-group label {
  font-size: 14px;
}

.form-group input {
  width: 100%;
}

.error-msg {
  color: var(--fluent-status-danger);
  font-size: 12px;
  margin-top: 8px;
}

.dialog-footer-grid {
  padding: 16px 24px;
  background-color: var(--fluent-bg-solid);
  border-top: 1px solid var(--fluent-stroke-default);
  border-radius: 0 0 8px 8px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.dialog-footer-grid button {
  width: 100%;
  justify-content: center;
}

.encoders-dialog {
  width: 420px;
}

.encoders-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.encoder-search {
  width: 100%;
  height: 36px;
  padding: 6px 10px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 4px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font-size: 14px;
  outline: none;
}

.encoder-search:hover {
  background: var(--fluent-control-fill-secondary);
}

.encoder-search:focus {
  border-color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-default);
}

.encoder-results {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 140px;
  overflow-y: auto;
  padding-right: 2px;
}

.encoder-item {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--fluent-text-primary);
  font-family: var(--font-mono, Consolas, monospace);
  font-size: 15px;
  line-height: 1.35;
  text-align: left;
  overflow-wrap: anywhere;
}

.encoder-item:hover {
  background: var(--fluent-control-fill-secondary);
}

.encoder-target-overlay {
  z-index: 1100;
}

.encoder-target-dialog {
  width: 380px;
}

.encoder-target-name {
  padding: 12px;
  border-radius: 6px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font-family: var(--font-mono, Consolas, monospace);
  font-size: 15px;
  overflow-wrap: anywhere;
}

.encoder-target-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.encoder-target-actions button {
  justify-content: center;
  min-width: 0;
}

.no-encoders {
  padding: 16px;
  border-radius: 8px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-secondary);
  text-align: center;
  font-size: 13px;
}

@media (max-width: 900px) {
  .preview-grid {
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    padding: 16px;
  }

  .title-bar {
    flex-wrap: wrap;
    justify-content: space-between;
  }
}

@media (max-width: 520px) {
  .encoders-dialog,
  .encoder-target-dialog {
    width: min(420px, 90vw);
  }

  .encoder-target-actions {
    grid-template-columns: 1fr;
  }
}
</style>
