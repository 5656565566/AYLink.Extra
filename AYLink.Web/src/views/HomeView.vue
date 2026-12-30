<template>
  <div ref="page" class="page-container" :class="{ 'on-wall': isPreviewMode }">
    <div class="header" :inert="dialogOpen">
      <div v-if="selecting" class="title-bar selection-bar">
        <button class="transparent toolbar-icon" :aria-label="t('HomeView.ExitSelection', '退出多选')" @click="finishSelection">
          <Dismiss20Regular />
        </button>
        <strong aria-live="polite">{{ t('HomeView.SelectedDevices', '已选 {0} 台', selectedDeviceCount) }}</strong>
        <button class="transparent select-all" @click="toggleSelectAll">
          {{ selectedDeviceCount === visibleDevices.length ? t('HomeView.DeselectAll', '取消全选') : t('HomeView.SelectAll', '全选') }}
        </button>
        <button
          class="transparent toolbar-icon remove-selected"
          :aria-label="t('HomeView.DeleteSelectedDevices', '删除设备')"
          :disabled="!selectedDeviceCount"
          @click="deleteSelectedDevices"
        >
          <Delete20Regular />
        </button>
      </div>
      <div v-else class="title-bar">
        <slot name="navigation"></slot>
        <div
          v-if="isCompact && (groupMenuOpen || showMoreActionsMenu)"
          class="flyout-backdrop"
          @mousedown.prevent
          @click="dismissFlyout"
        ></div>
        <div class="group-select" role="group" :aria-label="t('HomeView.DeviceGroup', '设备分组')">
          <div class="group-picker" @focusout="leaveGroupPicker" @keydown.esc.stop.prevent="closeGroupMenu">
            <button
              ref="groupTrigger"
              class="group-trigger"
              :class="{ current: selectedGroupId === 0 }"
              :title="isPhone ? groupLabel : undefined"
              :aria-expanded="groupMenuOpen"
              aria-haspopup="listbox"
              @click="groupMenuOpen ? closeGroupMenu() : openGroupMenu()"
              @keydown.down.prevent="openGroupMenu"
            >
              <span>{{ groupLabel }}</span>
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 6l5 5 5-5" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" />
              </svg>
            </button>
            <div v-if="groupMenuOpen" class="dropdown-menu group-menu">
              <Search20Regular v-if="isCompact" class="search-icon" aria-hidden="true" />
              <input
                ref="groupSearch"
                v-model="groupQuery"
                type="search"
                autocomplete="off"
                role="combobox"
                aria-expanded="true"
                :aria-controls="groupListId"
                :aria-activedescendant="highlightedGroup ? `${groupListId}-${highlightedGroup.Id}` : undefined"
                :aria-label="t('HomeView.GroupSearchPlaceholder', '搜索分组')"
                :placeholder="t('HomeView.GroupSearchPlaceholder', '搜索分组')"
                @keydown="handleGroupKey"
              />
              <div :id="groupListId" class="group-options" role="listbox" :aria-label="t('HomeView.DeviceGroup', '设备分组')">
                <button
                  v-for="group in filteredGroups"
                  :id="`${groupListId}-${group.Id}`"
                  :key="group.Id"
                  class="dropdown-item group-option"
                  :class="{ highlighted: highlightedGroup?.Id === group.Id, 'all-devices': group.Id === 0 }"
                  role="option"
                  tabindex="-1"
                  :aria-selected="group.Id === selectedGroupId"
                  @mousedown.prevent
                  @click="chooseGroup(group.Id)"
                >
                  <span>{{ group.Name }}</span>
                  <Checkmark20Regular v-if="isPhone && group.Id === selectedGroupId" class="selected-mark" aria-hidden="true" />
                  <small>{{ group.count }}</small>
                </button>
                <p v-if="!filteredGroups.length">{{ t('HomeView.NoGroupsMatched', '没有匹配的分组') }}</p>
              </div>
            </div>
          </div>
          <button
            v-for="group in visibleShortcuts"
            :key="group.Id"
            class="group-shortcut"
            :class="{ current: selectedGroupId === group.Id }"
            :title="group.Name"
            :aria-pressed="selectedGroupId === group.Id"
            @click="chooseGroup(group.Id)"
          >
            <span>{{ group.Name }}</span>
            <small>{{ group.count }}</small>
          </button>
        </div>
        <div class="actions">
          <button
            v-if="isCompact"
            class="transparent toolbar-icon change-view"
            :title="viewLabel"
            :aria-label="viewLabel"
            @click="toggleDeviceViewMode"
          >
            <TextBulletListLtr20Regular v-if="isPreviewMode" />
            <Grid20Regular v-else />
          </button>
          <button
            v-if="canManageDevices"
            class="transparent add-device"
            :class="{ 'toolbar-icon': isPhone }"
            :title="t('HomeView.AddDevice', '添加设备')"
            :aria-label="t('HomeView.AddDevice', '添加设备')"
            @click="openAddDeviceDialog"
          >
            <Add24Regular />
            <span v-if="!isPhone">{{ t('HomeView.AddDevice', '添加设备') }}</span>
          </button>
          
          <div class="dropdown-container">
            <button
              ref="moreTrigger"
              class="transparent more-actions"
              :class="{ 'toolbar-icon': isCompact }"
              :title="t('HomeView.MoreActions', '更多操作')"
              :aria-label="t('HomeView.MoreActions', '更多操作')"
              :aria-expanded="showMoreActionsMenu"
              @click.stop="toggleMoreActionsMenu"
            >
              <MoreHorizontal24Regular />
              <span v-if="!isCompact">{{ t('HomeView.MoreActions', '更多操作') }}</span>
            </button>
            <div v-if="showMoreActionsMenu" class="dropdown-menu">
              <button class="dropdown-item" @click.stop="handleRefreshDevices">
                <ArrowClockwise20Regular class="item-icon" />
                {{ t('HomeView.RefreshDevices', '刷新设备') }}
              </button>
              <button
                v-if="isCompact && canManageDevices"
                class="dropdown-item begin-selection"
                :disabled="!visibleDevices.length"
                @click.stop="beginSelection"
              >
                <CheckboxChecked20Regular class="item-icon" />
                {{ t('HomeView.SelectDevices', '多选设备') }}
              </button>
              <button v-if="!isCompact" class="dropdown-item" @click.stop="toggleDeviceViewMode">
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M2.5 3H13.5M2.5 8H13.5M2.5 13H13.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>
                  <path d="M3 3H6V6H3V3ZM10 3H13V6H10V3ZM3 10H6V13H3V10ZM10 10H13V13H10V10Z" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/>
                </svg>
                {{ isPreviewMode ? t('HomeView.ListView', '列表视图') : t('HomeView.PreviewView', '预览视图') }}
              </button>
              <button
                v-if="!isCompact && canManageDevices"
                class="dropdown-item danger"
                :disabled="selectedDeviceCount === 0"
                @click.stop="deleteSelectedDevices"
              >
                <svg class="item-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M5.5 3.5V2.5C5.5 1.94772 5.94772 1.5 6.5 1.5H9.5C10.0523 1.5 10.5 1.94772 10.5 2.5V3.5M3 3.5H13M4 3.5V12.5C4 13.3284 4.67157 14 5.5 14H10.5C11.3284 14 12 13.3284 12 12.5V3.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                {{ t('HomeView.DeleteSelectedDevices', '删除设备') }}<template v-if="selectedDeviceCount > 0"> ({{ selectedDeviceCount }})</template>
              </button>
              <button v-if="!isCompact" class="dropdown-item" disabled>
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
    
    <div class="content-area" :inert="dialogOpen">
      <div v-if="!isPreviewMode && !isCompact" class="list-header">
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
        <Phone24Regular v-if="isCompact" aria-hidden="true" />
        <template v-if="selectedGroupId !== 0">
          <p>{{ t('HomeView.EmptyGroup', '该分组暂无设备') }}</p>
          <button class="transparent" @click="openGroupMenu">{{ t('HomeView.SwitchGroup', '切换分组') }}</button>
        </template>
        <template v-else-if="isCompact">
          <p>{{ t('HomeView.EmptyList', '暂无设备') }}</p>
          <button v-if="canManageDevices" class="transparent" @click="openAddDeviceDialog">{{ t('HomeView.AddDevice', '添加设备') }}</button>
        </template>
        <p v-else>{{ t('HomeView.NoDevices', '没有可用的设备，请点击「添加设备」按钮') }}</p>
      </div>
      <div v-else-if="!isPreviewMode" ref="deviceList" class="list-body">
        <div
          v-for="{ device, groups, firstGroup, online, showQuickActions } in deviceRows"
          :key="device.Id"
          class="list-row"
          :class="{ 'list-row--selected': isDeviceSelected(device.Id) }"
          @click="!isCompact && toggleDeviceSelection(device.Id)"
        >
          <button
            v-if="isCompact"
            class="row-target"
            :title="previewInfo(device)"
            :aria-pressed="selecting ? isDeviceSelected(device.Id) : undefined"
            :disabled="!selecting && !hasDeviceActions(device) && groups.length < 2"
            @click.stop="activateRow(device, $event)"
          >
            <span v-if="selecting" class="selection-box" aria-hidden="true">
              <Checkmark20Regular v-if="isDeviceSelected(device.Id)" />
            </span>
            <span v-else class="transport" :class="{ offline: !online }" role="img" :aria-label="statusLabel(device)">
              <component :is="transportIcon(device)" />
            </span>
            <span class="col-info">
              <span class="device-name">{{ deviceName(device) }}</span>
              <span class="device-ip">{{ deviceAddress(device) }}</span>
            </span>
          </button>
          <div v-else class="col-info">
            <div class="device-name">{{ deviceName(device) }}</div>
            <div class="device-ip">{{ deviceAddress(device) }}</div>
          </div>
          <div v-if="!isCompact" class="col-group">
            <button
              v-for="group in groups"
              :key="group.Id"
              class="group-link"
              :title="group.Name"
              @click.stop="chooseGroup(group.Id)"
            >{{ group.Name }}</button>
          </div>
          <div v-else-if="!selecting && firstGroup" class="members">
            <button
              class="group-link"
              :class="{ ungrouped: firstGroup.Id < 0 }"
              :title="firstGroup.Name"
              @click.stop="chooseGroup(firstGroup.Id)"
            ><span>{{ firstGroup.Name }}</span></button>
            <button
              v-if="groups.length > 1"
              class="extra-groups"
              :aria-label="t('HomeView.ShowMemberships', '查看所有所属分组')"
              @click.stop="openDeviceMenu(device.Id, $event)"
            >+{{ groups.length - 1 }}</button>
          </div>
          <div v-if="!isCompact" class="col-conn">
            <div class="connection-badge">
              <PlugConnected20Regular v-if="getStoredDeviceTransport(device) === 'usb'" class="connection-icon" />
              <Desktop20Regular v-else-if="getStoredDeviceTransport(device) === 'emulator'" class="connection-icon" />
              <Wifi120Regular v-else class="connection-icon" />
              <span v-if="getStoredDeviceTransport(device) === 'usb'">{{ t('HomeView.USB', 'USB') }}</span>
              <span v-else-if="getStoredDeviceTransport(device) === 'emulator'">{{ t('HomeView.Emulator', '模拟器') }}</span>
              <span v-else>{{ t('HomeView.WiFi', 'WiFi') }}</span>
            </div>
          </div>
          <div v-if="!selecting" class="col-actions">
            <button v-if="canControlDevices && showQuickActions" class="icon-btn" :title="t('HomeView.StartCast', '启动投屏')" @click.stop="openScreencast(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4.5 3.5L12.5 8L4.5 12.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button v-if="canAccessFiles && showQuickActions" class="icon-btn" :title="t('FilePage.Title', '文件管理')" @click.stop="openFileManager(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M2 3.5C2 2.67157 2.67157 2 3.5 2H6.5L8 4H12.5C13.3284 4 14 4.67157 14 5.5V12.5C14 13.3284 13.3284 14 12.5 14H3.5C2.67157 14 2 13.3284 2 12.5V3.5Z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button v-if="canControlDevices && showQuickActions" class="icon-btn" :title="t('AppPage.Title', '应用管理')" @click.stop="openAppManager(device)">
              <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 4.5H13M6 8H13M6 11.5H13M3 4.5H3.01M3 8H3.01M3 11.5H3.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </button>
            <button
              v-if="isCompact ? hasDeviceActions(device) : canManageDevices || canControlDevices || canAccessTerminal"
              class="icon-btn device-menu-trigger"
              :title="t('HomeView.MoreActions', '更多操作')"
              :aria-label="`${deviceName(device)} · ${t('HomeView.MoreActions', '更多操作')}`"
              :aria-expanded="activeMenuDeviceId === device.Id"
              @click.stop="openDeviceMenu(device.Id, $event)"
            >
              <MoreVertical20Regular v-if="isCompact" />
              <MoreHorizontal20Regular v-else />
            </button>
          </div>
        </div>
      </div>
      <div v-else ref="deviceList" class="preview-grid">
        <article v-for="device in visibleDevices" :key="device.Id" class="preview-card">
          <button
            class="preview-screen-button"
            :title="previewLabel(device)"
            :aria-label="previewLabel(device)"
            :disabled="!canControlDevices || !isDevicePreviewOnline(device)"
            @click="openScreencast(device)"
          >
            <LinkDismiss24Regular v-if="!isDevicePreviewOnline(device)" class="preview-offline" aria-hidden="true" />
            <img
              v-else-if="getDevicePreviewUrl(device.Id)"
              class="preview-image"
              :src="getDevicePreviewUrl(device.Id)"
              alt=""
              @load="updatePreviewOrientation"
              @error="revokePreviewObjectUrl(device.Id)"
            />
            <span v-else-if="isDevicePreviewLoading(device.Id)" class="spinner"></span>
            <ImageOff24Regular v-else class="preview-unavailable" aria-hidden="true" />
          </button>
          <button
            class="preview-name-bar"
            :title="previewInfo(device)"
            :disabled="!hasDeviceActions(device)"
            :aria-expanded="activeMenuDeviceId === device.Id"
            @click.stop="openDeviceMenu(device.Id, $event)"
          >
            <span>{{ deviceName(device) }}</span>
            <MoreVertical20Regular v-if="hasDeviceActions(device)" aria-hidden="true" />
          </button>
        </article>
      </div>
    </div>

    <Teleport to="body">
      <component
        :is="isCompact ? 'dialog' : 'div'"
        v-if="menuDevice"
        ref="menuLayer"
        :class="{ 'sheet-cover': isCompact, 'on-wall': isPreviewMode }"
        :aria-label="deviceName(menuDevice)"
        @click.self="closeDeviceMenu"
        @cancel.prevent="closeDeviceMenu"
      >
        <div
          ref="deviceMenu"
          class="dropdown-container dropdown-menu device-menu"
          :tabindex="isCompact ? undefined : -1"
          :style="dragY ? { transform: `translateY(${dragY}px)` } : deviceMenuStyle"
        >
          <template v-if="isCompact">
            <div
              v-if="isPhone"
              class="sheet-grab"
              @pointerdown="startDrag"
              @pointermove="moveDrag"
              @pointerup="endDrag"
              @pointercancel="resetDrag"
            ></div>
            <div class="sheet-head">
              <span class="transport" :class="{ offline: !isDevicePreviewOnline(menuDevice) }">
                <component :is="transportIcon(menuDevice)" />
              </span>
              <div class="col-info">
                <span class="device-name">{{ deviceName(menuDevice) }}</span>
                <span class="device-ip">{{ [deviceAddress(menuDevice), statusLabel(menuDevice)].filter(Boolean).join(' · ') }}</span>
              </div>
              <button class="transparent toolbar-icon dismiss" :aria-label="t('Common.Close', '关闭')" @click="closeDeviceMenu">
                <Dismiss20Regular />
              </button>
            </div>
            <div v-if="menuGroups.length" class="sheet-groups">
              <button
                v-for="group in menuGroups"
                :key="group.Id"
                class="group-link"
                :title="group.Name"
                @click="chooseGroup(group.Id)"
              ><span>{{ group.Name }}</span></button>
            </div>
          </template>
          <div :class="{ 'sheet-actions': isCompact }">
            <template v-if="(!isPreviewMode && !isCompact) || isDevicePreviewOnline(menuDevice)">
              <button v-if="canControlDevices && (isPreviewMode || isCompact)" class="dropdown-item" @click="openScreencast(menuDevice)">
                <Play20Regular v-if="isCompact" />{{ t('HomeView.StartCast', '启动投屏') }}
              </button>
              <button v-if="canControlDevices" class="dropdown-item" @click="openNewDisplayScreencast(menuDevice)">
                <WindowNew20Regular v-if="isCompact" />{{ t('HomeView.NewDisplay', '新建显示') }}
              </button>
              <button v-if="canAccessFiles && (isPreviewMode || isCompact)" class="dropdown-item" @click="openFileManager(menuDevice)">
                <Folder20Regular v-if="isCompact" />{{ t('FilePage.Title', '文件管理') }}
              </button>
              <button v-if="canControlDevices && (isPreviewMode || isCompact)" class="dropdown-item" @click="openAppManager(menuDevice)">
                <Apps20Regular v-if="isCompact" />{{ t('AppPage.Title', '应用管理') }}
              </button>
              <button v-if="canAccessTerminal" class="dropdown-item" @click="openTerminal(menuDevice)">
                <WindowConsole20Regular v-if="isCompact" />{{ t('HomeView.OpenTerminal', '打开终端') }}
              </button>
              <div v-if="isCompact && canManageDevices && (canControlDevices || canAccessFiles || canAccessTerminal)" class="dropdown-divider"></div>
            </template>
            <template v-if="canManageDevices">
              <button class="dropdown-item" @click="openDeviceSettings(menuDevice)">
                <Settings20Regular v-if="isCompact" />{{ t('DeviceSettings.Title', '设备设置') }}
              </button>
              <button class="dropdown-item" @click="openRenameDialog(menuDevice)">
                <Edit20Regular v-if="isCompact" />{{ t('HomeView.RenameDevice', '重命名设备') }}
              </button>
              <div v-if="!isCompact" class="dropdown-divider"></div>
              <button class="dropdown-item danger" @click="deleteDevice(menuDevice.Id)">
                <Delete20Regular v-if="isCompact" />{{ t('HomeView.DeleteDevices', '删除设备') }}
              </button>
            </template>
          </div>
        </div>
      </component>
    </Teleport>

    <!-- 添加设备弹窗 -->
    <AddDeviceDialog
      v-if="showAddDialog"
      :devices="devices"
      @close="showAddDialog = false"
      @added="onDeviceAdded"
    />

    <DialogOverlay v-if="showRenameDialog" class="dialog-overlay" @click.self="closeRenameDialog" @keydown.esc.stop="closeRenameDialog">
      <div class="dialog">
        <div class="dialog-header">
          <h3 class="dialog-title">{{ t('HomeView.RenameDevice', '重命名设备') }}</h3>
        </div>
        <div class="dialog-content">
          <p class="dialog-subtitle">{{ t('HomeView.RenameDeviceSubtitle', '为设备设置一个更容易识别的名称') }}</p>
          <div class="form-group">
            <input type="text" v-model="renameDeviceName" :placeholder="t('Devices.NameRequired', '请输入设备名称')" autofocus @keyup.enter="submitRenameDevice" />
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
import { computed, nextTick, onDeactivated, onMounted, onUnmounted, ref, useId, watch, type CSSProperties } from 'vue';
import AddDeviceDialog from '../features/home/components/AddDeviceDialog.vue';
import DialogOverlay from '../components/DialogOverlay.vue';
import { useDialog } from '../services/dialog';
import {
  Add24Regular,
  Apps20Regular,
  ArrowClockwise20Regular,
  CheckboxChecked20Regular,
  Checkmark20Regular,
  Delete20Regular,
  Desktop20Regular,
  Dismiss20Regular,
  Edit20Regular,
  Folder20Regular,
  Grid20Regular,
  ImageOff24Regular,
  LinkDismiss24Regular,
  MoreHorizontal20Regular,
  MoreHorizontal24Regular,
  MoreVertical20Regular,
  Phone24Regular,
  Play20Regular,
  PlugConnected20Regular,
  Search20Regular,
  Settings20Regular,
  TextBulletListLtr20Regular,
  Wifi120Regular,
  WindowConsole20Regular,
  WindowNew20Regular,
} from '@vicons/fluent';
import { useHomeDevices } from '../features/home/useHomeDevices';
import type { DeviceSummary } from '../types/devices';

defineOptions({ name: 'HomeView' });

const {
  t,
  devices,
  fetchDevices,
  isPreviewMode,
  visibleDevices,
  selectedDeviceCount,
  selecting,
  beginSelection,
  finishSelection,
  toggleSelectAll,
  loading,
  showAddDialog,
  showMoreActionsMenu,
  renaming,
  renameError,
  showRenameDialog,
  renameDeviceName,
  activeMenuDeviceId,
  selectedGroupId,
  groupDropdownOptions,
  groupShortcuts,
  canManageDevices,
  canControlDevices,
  canAccessFiles,
  canAccessTerminal,
  getDeviceGroups,
  prepareGroupDropdown,
  selectGroup,
  isDeviceSelected,
  toggleDeviceSelection,
  getDevicePreviewUrl,
  isDevicePreviewLoading,
  isDevicePreviewOnline,
  revokePreviewObjectUrl,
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
  openDeviceSettings
} = useHomeDevices();

const { currentDialog } = useDialog();
const width = ref(window.innerWidth);
const isCompact = computed(() => width.value < 960);
const isPhone = computed(() => width.value < 640);
const page = ref<HTMLElement>();
const dialogOpen = computed(() => isCompact.value && (showAddDialog.value || showRenameDialog.value || !!currentDialog.value));
const viewLabel = computed(() => isPreviewMode.value ? t('HomeView.ListView', '列表视图') : t('HomeView.DeviceWall', '设备墙'));
const moreTrigger = ref<HTMLButtonElement>();
const deviceList = ref<HTMLElement>();
const groupTrigger = ref<HTMLButtonElement>();
const groupSearch = ref<HTMLInputElement>();
const groupListId = useId();
const groupMenuOpen = ref(false);
const groupQuery = ref('');
const groupIndex = ref(-1);
const groupLabel = computed(() => {
  if (isPhone.value && selectedGroupId.value !== 0) {
    const selected = groupDropdownOptions.value.find(group => group.Id === selectedGroupId.value);
    if (selected) return selected.Name;
  }
  return t('HomeView.AllGroups', '全部分组');
});
const visibleShortcuts = computed(() => {
  if (isPhone.value) return [];
  if (!isCompact.value) return groupShortcuts.value;

  const current = groupShortcuts.value.find(group => group.Id === selectedGroupId.value);
  return current ? [current] : groupShortcuts.value.slice(0, 1);
});
const filteredGroups = computed(() => {
  const query = groupQuery.value.trim().toLowerCase();
  return groupDropdownOptions.value.filter(group => group.Name.toLowerCase().includes(query));
});
const highlightedGroup = computed(() => filteredGroups.value[groupIndex.value]);

watch(groupQuery, () => {
  groupIndex.value = groupQuery.value.trim() ? 0 : -1;
  const list = document.getElementById(groupListId);
  if (list) list.scrollTop = 0;
});

const openGroupMenu = async () => {
  groupQuery.value = '';
  groupIndex.value = -1;
  groupMenuOpen.value = true;
  void prepareGroupDropdown();
  await nextTick();
  groupSearch.value?.focus({ preventScroll: true });
  document.getElementById(`${groupListId}-${selectedGroupId.value}`)?.scrollIntoView({ block: 'nearest' });
};

const closeGroupMenu = () => {
  groupMenuOpen.value = false;
  groupTrigger.value?.focus();
};

const dismissFlyout = () => {
  if (groupMenuOpen.value) closeGroupMenu();
  if (showMoreActionsMenu.value) {
    showMoreActionsMenu.value = false;
    moreTrigger.value?.focus({ preventScroll: true });
  }
};

const leaveGroupPicker = (event: FocusEvent) => {
  if (event.currentTarget instanceof HTMLElement && event.relatedTarget instanceof Node
    && event.currentTarget.contains(event.relatedTarget)) return;
  groupMenuOpen.value = false;
};

const chooseGroup = (id: number) => {
  if (groupMenuOpen.value) closeGroupMenu();
  selectGroup(id);
  if (deviceList.value) deviceList.value.scrollTop = 0;
};

const onDeviceAdded = async () => {
  if (isCompact.value) chooseGroup(0);
  await fetchDevices();
};

const handleGroupKey = async (event: KeyboardEvent) => {
  if (event.isComposing || !filteredGroups.value.length) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    if (highlightedGroup.value) chooseGroup(highlightedGroup.value.Id);
    return;
  }
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  event.preventDefault();

  const length = filteredGroups.value.length;
  const step = event.key === 'ArrowDown' ? 1 : -1;
  const index = groupIndex.value < 0 && step < 0 ? 0 : groupIndex.value;
  groupIndex.value = (index + step + length) % length;
  await nextTick();
  document.getElementById(`${groupListId}-${highlightedGroup.value?.Id}`)?.scrollIntoView({ block: 'nearest' });
};

const deviceRows = computed(() => visibleDevices.value.map(device => {
  const groups = getDeviceGroups(device);
  const firstGroup = groups.find(group => group.Id === selectedGroupId.value) ?? groups[0];
  const online = isDevicePreviewOnline(device);
  const showQuickActions = !isCompact.value || (!isPhone.value && online);
  return { device, groups, firstGroup, online, showQuickActions };
}));

const deviceName = (device: DeviceSummary) => device.Name || device.Serial || t('Devices.UnknownDevice', '未知设备');
const deviceAddress = (device: DeviceSummary) => device.IpAddress ? `${device.IpAddress}:${device.Port}` : device.Serial;
const statusLabel = (device: DeviceSummary) => isDevicePreviewOnline(device)
  ? t('HomeView.Online', '在线')
  : t('HomeView.Offline', '离线');
const transportIcon = (device: DeviceSummary) => {
  const transport = getStoredDeviceTransport(device);
  if (transport === 'usb') return PlugConnected20Regular;
  if (transport === 'emulator') return Desktop20Regular;
  return Wifi120Regular;
};

const activateRow = async (device: DeviceSummary, event: MouseEvent) => {
  if (selecting.value) {
    toggleDeviceSelection(device.Id);
  } else if (isDevicePreviewOnline(device) && canControlDevices.value) {
    await openScreencast(device);
  } else {
    await openDeviceMenu(device.Id, event);
  }
};

const previewLabel = (device: DeviceSummary) => {
  const label = [device.Name || device.Serial];
  if (!isDevicePreviewOnline(device)) {
    label.push(t('HomeView.DeviceOffline', '设备离线'));
  } else {
    if (!getDevicePreviewUrl(device.Id) && !isDevicePreviewLoading(device.Id)) label.push(t('HomeView.NoPreview', '暂无截图'));
    if (canControlDevices.value) label.push(t('HomeView.StartCast', '启动投屏'));
  }
  return label.filter(Boolean).join(' · ');
};

const previewInfo = (device: DeviceSummary) => {
  return [device.Name, deviceAddress(device), getDeviceGroups(device).map(group => group.Name).join(' / ')].filter(Boolean).join(' · ');
};

const hasDeviceActions = (device: DeviceSummary) => canManageDevices.value
  || (isDevicePreviewOnline(device) && (canControlDevices.value || canAccessFiles.value || canAccessTerminal.value));

const updatePreviewOrientation = (event: Event) => {
  const image = event.target;
  if (image instanceof HTMLImageElement) {
    image.classList.toggle('landscape', image.naturalWidth > image.naturalHeight);
  }
};

const menuDevice = computed(() => visibleDevices.value.find(device => device.Id === activeMenuDeviceId.value));
const menuGroups = computed(() => menuDevice.value ? getDeviceGroups(menuDevice.value) : []);
const menuLayer = ref<HTMLElement>();
const deviceMenu = ref<HTMLElement>();
const deviceMenuStyle = ref<CSSProperties>({});
let menuOpener: HTMLElement | undefined;

const openDeviceMenu = async (id: number, event: MouseEvent) => {
  if (!(event.currentTarget instanceof HTMLElement)) return;
  menuOpener = event.currentTarget;
  const bounds = menuOpener.getBoundingClientRect();
  toggleMenu(id);
  deviceMenuStyle.value = {};
  await nextTick();

  const menu = deviceMenu.value;
  if (!menu || activeMenuDeviceId.value !== id) return;

  if (menuLayer.value instanceof HTMLDialogElement) {
    menuLayer.value.showModal();
    return;
  }

  // 菜单高度随权限变化，优先向下展开，空间不足时在较宽裕的一侧滚动。
  const margin = 8;
  const gap = 6;
  const below = window.innerHeight - bounds.bottom;
  const above = below < menu.offsetHeight + gap + margin && bounds.top > below;
  deviceMenuStyle.value = {
    left: `${Math.max(margin, Math.min(bounds.right, window.innerWidth - margin) - menu.offsetWidth)}px`,
    maxHeight: `${(above ? bounds.top : below) - gap - margin}px`,
    ...(above ? { bottom: `${window.innerHeight - bounds.top + gap}px` } : { top: `${bounds.bottom + gap}px` })
  };
  if (event.detail === 0) menu.focus({ preventScroll: true });
};

const closeDeviceMenu = () => {
  const trigger = menuOpener;
  activeMenuDeviceId.value = null;
  void nextTick(() => trigger?.focus({ preventScroll: true }));
};

const dragY = ref(0);
let dragStart: number | undefined;
const startDrag = (event: PointerEvent) => {
  if (!event.isPrimary || !(event.currentTarget instanceof HTMLElement)) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  dragStart = event.clientY;
};

const moveDrag = (event: PointerEvent) => {
  if (event.isPrimary && dragStart !== undefined) dragY.value = Math.max(0, event.clientY - dragStart);
};

const resetDrag = () => {
  dragStart = undefined;
  dragY.value = 0;
};

const endDrag = (event: PointerEvent) => {
  if (!event.isPrimary) return;
  if (dragY.value > 48) closeDeviceMenu();
  resetDrag();
};

watch(activeMenuDeviceId, id => {
  if (id !== null) return;
  if (menuLayer.value instanceof HTMLDialogElement) menuLayer.value.close();
  menuOpener = undefined;
  resetDrag();
});

watch([isCompact, canManageDevices], finishSelection);

watch(dialogOpen, async (open, _, onCleanup) => {
  if (!open || !page.value?.isConnected) return;

  const trigger = document.activeElement;
  if (trigger instanceof HTMLButtonElement) {
    onCleanup(() => {
      void nextTick(() => trigger.focus({ preventScroll: true }));
    });
  }

  await nextTick();
  page.value?.querySelector<HTMLInputElement>('.dialog [autofocus]')?.focus({ preventScroll: true });
});

const dismissDeviceMenu = (event: Event) => {
  if (event instanceof KeyboardEvent) {
    if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || currentDialog.value) return;
    if (menuDevice.value) closeDeviceMenu();
    else if (showMoreActionsMenu.value || groupMenuOpen.value) dismissFlyout();
    else if (selecting.value) finishSelection();
    return;
  }

  if (event.type === 'resize') {
    width.value = window.innerWidth;
  } else if (isCompact.value || (event.target instanceof Node && deviceMenu.value?.contains(event.target))) {
    return;
  }
  activeMenuDeviceId.value = null;
};

onMounted(() => {
  document.addEventListener('keydown', dismissDeviceMenu);
  window.addEventListener('resize', dismissDeviceMenu);
  document.addEventListener('scroll', dismissDeviceMenu, true);
});
onDeactivated(() => {
  groupMenuOpen.value = false;
  activeMenuDeviceId.value = null;
  showMoreActionsMenu.value = false;
  if (selecting.value) finishSelection();
});
onUnmounted(() => {
  document.removeEventListener('keydown', dismissDeviceMenu);
  window.removeEventListener('resize', dismissDeviceMenu);
  document.removeEventListener('scroll', dismissDeviceMenu, true);
});
</script>

<style scoped>
.page-container {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.header {
  container-type: inline-size;
  padding: 16px 24px;
}

.title-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.group-select {
  display: flex;
  align-items: center;
  gap: 3px;
  max-width: 100%;
}

.group-picker {
  position: relative;
  flex: none;
}

.group-trigger,
.group-shortcut {
  position: relative;
  min-width: 0;
  height: 36px;
  padding: 0 11px;
  background: transparent;
  border: none;
  white-space: nowrap;
}

.group-trigger[aria-expanded="true"] svg {
  transform: rotate(180deg);
}

.group-shortcut span,
.group-option span {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.group-shortcut span {
  max-width: 120px;
}

.group-trigger:hover,
.group-shortcut:hover,
.group-trigger[aria-expanded="true"],
.group-select .current,
.group-option[aria-selected="true"],
.group-option.highlighted {
  background: var(--fluent-control-fill-secondary);
}

.group-select .current {
  font-weight: 600;
}

.group-select .current::after {
  content: '';
  position: absolute;
  left: calc(50% - 12px);
  bottom: 0;
  width: 24px;
  height: 3px;
  border-radius: 3px;
  background: var(--fluent-accent-default);
}

.group-select small {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--fluent-text-secondary);
}

.dropdown-menu.group-menu {
  left: 0;
  right: auto;
  width: min(290px, 100cqw);
  max-height: calc(100dvh - 80px);
  box-shadow: 0 6px 22px rgb(0 0 0 / 14%), 0 1px 4px rgb(0 0 0 / 12%);
}

.group-menu input {
  flex: none;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border-radius: 4px;
  border: 1px solid var(--fluent-stroke-secondary);
  border-bottom: 2px solid var(--fluent-text-tertiary);
  color: inherit;
  background: var(--fluent-control-fill-default);
  font: inherit;
  font-size: 14px;
  outline: none;
}

.group-menu input:focus {
  border-bottom-color: var(--fluent-accent-default);
}

.group-options {
  margin-top: 6px;
  max-height: min(332px, 50dvh);
  overflow-y: auto;
}

.group-options p {
  padding: 15px 10px;
  font-size: 14px;
  color: var(--fluent-text-secondary);
}

.group-options .group-option {
  position: relative;
  height: 36px;
  padding: 0 12px 0 15px;
  justify-content: space-between;
}

.group-option[aria-selected="true"]::before {
  content: '';
  position: absolute;
  left: 3px;
  height: 16px;
  width: 3px;
  border-radius: 3px;
  background-color: var(--fluent-accent-default);
}

.group-option.highlighted {
  outline: 1px solid var(--fluent-stroke-focus);
  outline-offset: -1px;
}

.group-option.all-devices:not(:only-child) {
  margin-bottom: 8px;
}

.group-option.all-devices:not(:only-child)::after {
  content: '';
  position: absolute;
  inset: auto 6px -5px;
  height: 1px;
  background-color: var(--fluent-stroke-default);
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.add-device svg,
.more-actions svg {
  width: 16px;
  height: 16px;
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
  gap: 12px;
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
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  grid-auto-rows: max-content;
  gap: 14px;
  padding: 12px 24px 24px;
  align-content: start;
}

.preview-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 10px;
  background: var(--fluent-bg-layer);
}

.preview-screen-button,
.preview-name-bar {
  flex: none;
  width: 100%;
  border: none;
  border-radius: 0;
  transform: none;
}

.preview-card button:disabled {
  cursor: default;
}

.preview-card button:focus-visible {
  outline: 2px solid var(--fluent-accent-default);
  outline-offset: -2px;
}

.preview-screen-button {
  position: relative;
  aspect-ratio: 9 / 16;
  overflow: hidden;
  padding: 0;
  background: var(--fluent-control-fill-secondary);
  color: var(--fluent-text-secondary);
}

.preview-screen-button svg {
  width: 40px;
  height: 40px;
}

.preview-screen-button .spinner {
  margin-bottom: 0;
}

.preview-image {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.preview-image.landscape {
  width: calc(100% * 16 / 9);
  height: calc(100% * 9 / 16);
  transform: rotate(90deg);
}

.preview-screen-button:enabled:hover .preview-image {
  filter: brightness(1.08);
}

.preview-name-bar {
  height: 32px;
  justify-content: space-between;
  padding: 0 4px 0 10px;
  gap: 4px;
  font-size: 15px;
  font-weight: 500;
  background: transparent;
}

.preview-name-bar span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preview-name-bar svg {
  flex: none;
  width: 20px;
  height: 20px;
}

.preview-name-bar:enabled:hover,
.preview-name-bar[aria-expanded="true"] {
  background: var(--fluent-control-fill-secondary);
}

.dropdown-menu.device-menu {
  position: fixed;
  right: auto;
  top: auto;
  margin-top: 0;
  width: 180px;
  overflow-y: auto;
  z-index: 1000;
}

.device-menu .dropdown-item {
  flex-shrink: 0;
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
  overflow-wrap: anywhere;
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
  flex-wrap: wrap;
  gap: 2px;
  min-width: 0;
}

.list-header .col-group {
  padding-left: 6px;
}

.group-link {
  display: block;
  background: transparent;
  border: none;
  padding: 4px 6px;
  max-width: 100%;
  font-size: 13px;
  color: var(--fluent-text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.group-link + .group-link {
  border-left: 1px solid var(--fluent-stroke-secondary);
}

.group-link:hover {
  color: var(--fluent-accent-default);
  background: var(--fluent-control-fill-secondary);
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

@container (max-width: 720px) {
  .group-shortcut:not(.current) {
    display: none;
  }

  .group-select:not(:has(.group-shortcut.current)) .group-shortcut:first-of-type {
    display: inline-flex;
  }

  .group-select button:not(.group-option) {
    padding-inline: 6px;
    gap: 4px;
  }
}

@container (max-width: 780px) {
  .list-header, .list-row {
    grid-template-columns: minmax(0, 1fr) 145px 165px;
  }

  .list-header .col-conn, .list-row .col-conn {
    display: none;
  }
}

@media (width < 960px) {
  .header {
    position: relative;
    container-type: normal;
    flex: none;
    padding: env(safe-area-inset-top) 12px 0;
    border-bottom: 1px solid var(--fluent-stroke-default);
  }

  .title-bar,
  .actions {
    align-items: center;
    flex-wrap: nowrap;
    gap: 6px;
    height: 55px;
  }

  .title-bar button,
  .device-menu button,
  .list-row button {
    border-radius: 6px;
    touch-action: manipulation;
    transform: none;
    -webkit-tap-highlight-color: transparent;
  }

  .toolbar-icon,
  .col-actions .icon-btn {
    flex: none;
    width: 42px;
    height: 44px;
    padding: 0;
    border: none;
  }

  .toolbar-icon svg,
  .col-actions .icon-btn svg,
  .dropdown-item svg {
    flex: none;
    width: 20px;
    height: 20px;
  }

  .actions .add-device svg,
  .actions .more-actions svg {
    width: 22px;
    height: 22px;
  }

  .actions .add-device:not(.toolbar-icon) {
    height: 44px;
    padding-inline: 9px;
    white-space: nowrap;
  }

  .group-select {
    flex: 1;
    min-width: 0;
    gap: 12px;
  }

  .group-trigger,
  .group-shortcut {
    height: 40px;
    padding-inline: 9px;
    gap: 6px;
  }

  .group-trigger {
    max-width: 100%;
    font-size: 15px;
    gap: 4px;
  }

  .group-trigger span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .group-trigger svg,
  .group-select small {
    flex: none;
  }

  .group-select .current:not(:hover) {
    background: transparent;
  }

  .flyout-backdrop {
    position: fixed;
    inset: 0;
    z-index: 99;
  }

  .dropdown-menu {
    border-radius: 12px;
    border-color: var(--fluent-stroke-secondary);
    box-shadow: 0 10px 38px rgb(0 0 0 / 16%), 0 2px 6px rgb(0 0 0 / 8%);
  }

  .on-wall .dropdown-menu {
    background: var(--fluent-glass-solid, var(--fluent-popup-solid));
  }

  .dropdown-menu.group-menu,
  .actions .dropdown-menu {
    margin-top: 12px;
    max-height: calc(100dvh - 88px - env(safe-area-inset-top));
  }

  .dropdown-menu.group-menu {
    width: 308px;
  }

  .group-menu .search-icon {
    position: absolute;
    top: 19px;
    left: 19px;
    width: 18px;
    height: 18px;
    color: var(--fluent-text-secondary);
    pointer-events: none;
  }

  .group-menu input {
    height: 40px;
    padding-left: 36px;
    border-radius: 6px;
    font-size: 15px;
  }

  .group-options {
    max-height: none;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .group-options .group-option {
    height: 44px;
  }

  .group-option small {
    font-size: 13px;
  }

  .actions .dropdown-menu {
    min-width: 168px;
    padding: 6px;
    overflow-y: auto;
  }

  .actions .dropdown-item,
  .sheet-actions .dropdown-item {
    flex: none;
    height: 46px;
    padding: 0 15px;
    gap: 14px;
    font-size: 15px;
    white-space: nowrap;
  }

  .selection-bar strong {
    margin-left: 8px;
    font-size: 15px;
    font-weight: 600;
  }

  .select-all {
    margin-left: auto;
    padding-inline: 10px;
    height: 40px;
  }

  .remove-selected {
    color: var(--fluent-status-danger);
  }

  .remove-selected:disabled {
    opacity: .45;
  }

  .list-body,
  .preview-grid {
    overscroll-behavior: contain;
    scrollbar-width: none;
    padding-bottom: env(safe-area-inset-bottom);
  }

  .list-row {
    display: flex;
    padding: 0 12px 0 20px;
    gap: 18px;
    cursor: default;
  }

  .list-row + .list-row::after {
    content: '';
    position: absolute;
    top: 0;
    left: 70px;
    right: 16px;
    height: 1px;
    background: var(--fluent-stroke-default);
  }

  .list-row--selected,
  .list-row:has(.row-target:active) {
    background: var(--fluent-accent-subtle);
  }

  .list-row--selected::before {
    display: none;
  }

  .row-target {
    flex: 1;
    min-height: 72px;
    min-width: 0;
    justify-content: flex-start;
    text-align: left;
    gap: 13px;
    padding: 0;
    border: none;
    background: transparent;
  }

  .row-target:disabled {
    cursor: default;
  }

  .transport {
    flex: none;
    display: grid;
    place-items: center;
    position: relative;
    width: 37px;
    height: 37px;
    border-radius: 11px;
    background: var(--fluent-accent-subtle);
  }

  .transport svg {
    width: 22px;
    height: 22px;
  }

  .transport::after {
    content: '';
    position: absolute;
    right: -2px;
    bottom: -1px;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    border: 2px solid var(--fluent-popup-layer);
    background: #20a465;
  }

  .transport.offline {
    color: var(--fluent-text-secondary);
  }

  .transport.offline::after {
    background: #90929e;
  }

  .selection-box {
    flex: none;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    margin: 0 9px 0 8px;
    border: 1px solid var(--fluent-text-tertiary);
    border-radius: 5px;
  }

  .list-row--selected .selection-box {
    background: var(--fluent-accent-default);
    border-color: transparent;
    color: white;
  }

  .selection-box svg {
    width: 16px;
    height: 16px;
  }

  .col-info {
    min-width: 0;
    gap: 3px;
  }

  .device-name,
  .device-ip {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .device-name {
    font-size: 15px;
    line-height: 21px;
  }

  .device-ip {
    font-size: 12.5px;
    font-variant-numeric: tabular-nums;
    line-height: 18px;
  }

  .members,
  .sheet-groups {
    display: flex;
    align-items: center;
  }

  .members {
    flex: none;
    width: 24%;
  }

  .group-link,
  .extra-groups {
    min-width: 0;
    height: 26px;
    padding: 0 9px;
    color: var(--fluent-text-secondary);
    border: none;
    font-size: 12px;
    background: var(--fluent-control-fill-secondary);
  }

  .group-link {
    position: relative;
    overflow: visible;
  }

  .group-link span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* 保留 26px 标签外观，将触控区域扩展到 42px。 */
  .group-link::after {
    content: '';
    position: absolute;
    inset: -8px 0;
  }

  .extra-groups {
    flex: none;
    padding: 0 5px;
    height: 42px;
  }

  .group-link.ungrouped,
  .extra-groups,
  .col-actions .icon-btn:not(:hover) {
    background: transparent;
  }

  .group-link:hover,
  .extra-groups:hover {
    color: var(--fluent-accent-default);
    background: var(--fluent-accent-subtle);
  }

  .col-actions {
    flex: none;
    width: 168px;
    gap: 0;
  }

  .preview-grid {
    padding: 16px 18px max(16px, env(safe-area-inset-bottom));
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .preview-card {
    border: none;
    box-shadow: 0 0 0 1px var(--fluent-stroke-default), 0 2px 4px rgb(0 0 0 / 4%);
  }

  .empty-state svg {
    width: 42px;
    height: 42px;
  }

  .empty-state button {
    color: var(--fluent-accent-default);
  }

  .sheet-cover[open] {
    display: flex;
    align-items: center;
    justify-content: center;
    inset: 0;
    width: 100%;
    height: 100dvh;
    max-width: none;
    max-height: none;
    background: transparent;
    border: 0;
    color: inherit;
    /* 打开时浏览器会聚焦操作按钮，入场动画期间禁止自动滚动外层。 */
    overflow: clip;
  }

  .sheet-cover::backdrop {
    background: var(--fluent-overlay-subtle);
  }

  .sheet-cover .device-menu {
    position: relative;
    width: min(100%, 360px);
    max-height: calc(100% - 22px - env(safe-area-inset-top));
    padding: 16px 9px max(12px, env(safe-area-inset-bottom));
    border-radius: 15px;
    overflow: hidden;
  }

  .sheet-head {
    display: flex;
    align-items: center;
    gap: 13px;
    margin-left: 10px;
  }

  .sheet-head .device-name {
    font-size: 16px;
  }

  .sheet-head .dismiss {
    margin-left: auto;
  }

  .sheet-groups {
    flex: none;
    gap: 6px;
    margin: 2px 10px 0;
    min-height: 42px;
    overflow-x: auto;
    scrollbar-width: thin;
  }

  .sheet-groups .group-link {
    flex: none;
    border: none;
  }

  .sheet-actions:not(:empty) {
    margin-top: 5px;
    padding-top: 6px;
    border-top: 1px solid var(--fluent-stroke-secondary);
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .sheet-actions .dropdown-divider {
    margin: 5px 10px;
  }

  .dialog {
    max-height: calc(100dvh - 24px);
  }

  .dialog-content {
    overflow-y: auto;
  }
}

@media (width < 640px) {
  .header {
    padding-inline: 6px;
  }

  .title-bar,
  .actions {
    gap: 1px;
  }

  .group-picker {
    position: static;
    max-width: 100%;
  }

  .group-trigger {
    font-weight: 600;
  }

  .group-select .current::after,
  .group-option[aria-selected="true"]::before {
    display: none;
  }

  .dropdown-menu.group-menu {
    margin-top: 5px;
    width: calc(100% - 16px);
    left: 8px;
    max-height: calc(100dvh - 72px - env(safe-area-inset-top));
  }

  .selected-mark {
    flex: none;
    width: 17px;
    height: 17px;
    color: var(--fluent-accent-default);
    margin-right: auto;
  }

  .list-row {
    padding: 0 6px 0 16px;
    gap: 0;
  }

  .list-row + .list-row::after {
    left: 66px;
  }

  .members {
    width: auto;
    max-width: 28%;
    margin: 0 2px 0 7px;
  }

  .col-actions {
    width: auto;
  }

  .col-actions .icon-btn {
    color: var(--fluent-text-secondary);
  }

  .preview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding: 12px 12px max(16px, env(safe-area-inset-bottom));
  }

  .sheet-cover[open] {
    align-items: flex-end;
  }

  .sheet-cover .device-menu {
    width: min(100%, 440px);
    border-radius: 20px 20px 0 0;
    border-bottom: none;
    padding-top: 0;
  }

  .sheet-grab {
    flex: none;
    display: grid;
    place-items: center;
    height: 22px;
    cursor: grab;
    touch-action: none;
  }

  .sheet-grab::before {
    content: '';
    width: 34px;
    height: 4px;
    border-radius: 4px;
    background: var(--fluent-text-tertiary);
    opacity: .5;
  }
}

@media (width < 640px) and (prefers-reduced-motion: no-preference) {
  .sheet-cover[open] .device-menu {
    animation: sheet-in .21s cubic-bezier(.15, .8, .25, 1);
  }
}

@keyframes sheet-in {
  from { transform: translateY(100%); }
}

@media (width < 360px) {
  .header {
    padding-inline: 4px;
  }

  .title-bar,
  .actions {
    gap: 0;
  }

  .toolbar-icon,
  .col-actions .icon-btn {
    width: 38px;
  }

  .group-trigger {
    font-size: 14px;
    padding-inline: 6px;
  }

  .list-row {
    padding-inline: 12px 3px;
  }

  .row-target {
    gap: 10px;
    min-height: 66px;
  }

  .transport {
    width: 32px;
    height: 32px;
    border-radius: 9px;
  }

  .transport svg {
    width: 20px;
    height: 20px;
  }

  .list-row + .list-row::after {
    left: 54px;
    right: 12px;
  }

  .members {
    max-width: 26%;
    margin-inline: 4px 0;
  }

  .members .group-link {
    padding-inline: 6px;
  }

  .device-ip {
    font-size: 12px;
  }
}

</style>
