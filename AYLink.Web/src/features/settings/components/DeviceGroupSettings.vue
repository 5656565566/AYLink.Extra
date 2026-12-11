<template>
  <SettingSection v-if="canManageGroupSection" :title="t('Settings.DeviceGroupManagement', '分组管理')">
    <div class="group-management-toolbar-card">
      <div class="group-management-toolbar">
        <input
          v-model.trim="groupSearchKeyword"
          type="text"
          class="ui-control ui-input group-management-toolbar__search"
          :placeholder="t('Settings.GroupSearchPlaceholder', '搜索分组名称或描述')"
        />
        <div class="group-management-toolbar__actions">
          <button class="ui-control ui-button" :disabled="groupManagementLoading" @click="refreshGroupManagementList">
            {{ t('Common.Refresh', '刷新') }}
          </button>
          <button class="ui-control ui-button primary" @click="openCreateGroupDialog">
            {{ t('Settings.CreateDeviceGroup', '新建设备分组') }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="groupManagementError" class="group-management-message group-management-message--error">
      {{ groupManagementError }}
    </div>
    <div v-else-if="groupManagementLoading" class="group-management-message">
      {{ t('Settings.Loading', '加载中...') }}
    </div>
    <div v-else-if="filteredDeviceGroups.length === 0" class="group-management-message">
      {{ t('Settings.EmptyDeviceGroups', '暂无设备分组') }}
    </div>
    <div v-else class="group-management-section">
      <div class="group-management-section__header" :class="{ expanded: isGroupManagementListExpanded }" @click="toggleGroupManagementList">
        <span class="group-management-section__title">
          {{ t('Settings.DeviceGroupList', '分组列表') }}
        </span>
        <span class="group-management-section__summary">
          {{ t('Settings.GroupCountSummary', '共 {0} 个分组', filteredDeviceGroups.length) }}
        </span>
        <svg class="group-management-section__chevron" :class="{ expanded: isGroupManagementListExpanded }" viewBox="0 0 24 24" width="20" height="20">
          <path fill="currentColor" d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"/>
        </svg>
      </div>
      <div class="group-management-section__body" :class="{ expanded: isGroupManagementListExpanded }">
        <div class="group-management-list">
          <article v-for="group in filteredDeviceGroups" :key="group.Id" class="group-card">
            <div class="group-card__header">
              <div class="group-card__title-wrap">
                <div class="group-card__title-line">
                  <h3 class="group-card__title">{{ group.Name }}</h3>
                  <span v-if="group.IsInternal" class="group-card__badge">
                    {{ t('Settings.InternalGroupBadge', '系统内置') }}
                  </span>
                </div>
                <p v-if="group.Description" class="group-card__description">{{ group.Description }}</p>
                <p v-else class="group-card__description group-card__description--muted">
                  {{ t('Settings.NoDescription', '暂无描述') }}
                </p>
                <p v-if="group.IsInternal" class="group-card__hint">
                  {{ t('Settings.InternalAllDevicesHint', '系统全量范围组，不可改名、删除，也不会作为普通业务分组显示在首页。') }}
                </p>
              </div>
              <div class="group-card__actions">
                <button class="ui-control ui-button" @click="openEditGroupDialog(group)">
                  {{ group.IsInternal ? t('Settings.ManageAuthorization', '管理授权') : t('Settings.Manage', '管理') }}
                </button>
                <button v-if="!group.IsInternal" class="ui-control ui-button ui-button-danger" @click="deleteDeviceGroup(group)">
                  {{ t('Common.Delete', '删除') }}
                </button>
              </div>
            </div>
            <div class="group-card__metrics">
              <div class="group-card__metric">
                <span class="group-card__metric-label">{{ t('Common.Devices', '设备') }}</span>
                <span class="group-card__metric-value">{{ group.DeviceCount ?? 0 }}</span>
              </div>
              <div v-if="canManageAccounts" class="group-card__metric">
                <span class="group-card__metric-label">{{ t('Settings.Roles', '角色') }}</span>
                <span class="group-card__metric-value">{{ group.RoleCount ?? 0 }}</span>
              </div>
              <div v-if="canManageAccounts" class="group-card__metric">
                <span class="group-card__metric-label">{{ t('Settings.Users', '用户') }}</span>
                <span class="group-card__metric-value">{{ group.UserCount ?? 0 }}</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  </SettingSection>

  <DialogOverlay v-if="showGroupDialog" class="dialog-overlay" @click.self="closeGroupDialog">
    <div class="dialog dialog--wide">
      <div class="dialog-header">
        <h3 class="dialog-title">
          {{ groupDialogMode === 'create' ? t('Settings.CreateDeviceGroup', '新建设备分组') : t('Settings.EditDeviceGroup', '编辑设备分组') }}
        </h3>
      </div>
      <div class="dialog-content dialog-content--group">
        <div class="group-dialog-form">
          <div class="form-group">
            <label class="group-dialog-form__label">{{ t('Settings.GroupName', '分组名称') }}</label>
            <input
              v-model.trim="groupForm.name"
              type="text"
              class="ui-control ui-input"
              :disabled="isEditingInternalGroup"
              :placeholder="t('Settings.GroupNamePlaceholder', '请输入设备分组名称')"
            />
          </div>
          <div class="form-group">
            <label class="group-dialog-form__label">{{ t('Settings.Description', '描述') }}</label>
            <textarea
              v-model.trim="groupForm.description"
              class="ui-control ui-textarea"
              rows="3"
              :disabled="isEditingInternalGroup"
              :placeholder="t('Settings.GroupDescriptionPlaceholder', '可以写这个分组的用途或归属范围')"
            ></textarea>
          </div>
          <div v-if="isEditingInternalGroup" class="group-dialog-form__hint">
            {{ t('Settings.InternalGroupLockedHint', '内置分组的名称和描述已锁定，你仍然可以在下面调整角色和用户的授权范围。') }}
          </div>
        </div>

        <div class="group-dialog-grid">
          <section v-if="canManageDevices" class="group-dialog-panel">
            <div class="group-dialog-panel__header">
              <div>
                <h4 class="group-dialog-panel__title">{{ t('Common.Devices', '设备') }}</h4>
                <p class="group-dialog-panel__summary">
                  {{ t('Settings.SelectedCount', '已选择 {0} 项', groupForm.deviceIds.length) }}
                </p>
              </div>
            </div>
            <input
              v-if="!isEditingInternalGroup"
              v-model.trim="deviceSearchKeyword"
              type="text"
              class="ui-control ui-input group-dialog-panel__search"
              :placeholder="t('Settings.DeviceSearchPlaceholder', '搜索设备名称或序列号')"
            />
            <div v-if="isEditingInternalGroup" class="group-dialog-static-note">
              {{ t('Settings.InternalGroupDeviceAutoInclude', '这个系统内置组会自动包含全部设备，不能在这里手动增删设备。') }}
            </div>
            <div v-else class="group-dialog-selection-list">
              <label v-for="device in filteredGroupDevices" :key="device.Id" class="group-dialog-selection-item">
                <input
                  type="checkbox"
                  :checked="hasGroupSelection('deviceIds', device.Id)"
                  @change="onGroupSelectionChange('deviceIds', device.Id, $event)"
                />
                <div class="group-dialog-selection-item__content">
                  <span class="group-dialog-selection-item__title">{{ device.Name || device.Serial || `#${device.Id}` }}</span>
                  <span class="group-dialog-selection-item__meta">{{ device.Serial || device.Status || t('Settings.UnknownDevice', '未命名设备') }}</span>
                </div>
              </label>
              <div v-if="filteredGroupDevices.length === 0" class="group-dialog-empty">
                {{ t('Settings.NoMatchingDevices', '没有匹配的设备') }}
              </div>
            </div>
          </section>

          <section v-if="canManageAccounts" class="group-dialog-panel">
            <div class="group-dialog-panel__header">
              <div>
                <h4 class="group-dialog-panel__title">{{ t('Settings.Roles', '角色') }}</h4>
                <p class="group-dialog-panel__summary">
                  {{ t('Settings.SelectedCount', '已选择 {0} 项', groupForm.roleIds.length) }}
                </p>
              </div>
            </div>
            <input
              v-model.trim="roleSearchKeyword"
              type="text"
              class="ui-control ui-input group-dialog-panel__search"
              :placeholder="t('Settings.RoleSearchPlaceholder', '搜索角色名称或描述')"
            />
            <div class="group-dialog-selection-list">
              <label v-for="role in filteredGroupRoles" :key="role.Id" class="group-dialog-selection-item">
                <input
                  type="checkbox"
                  :checked="hasGroupSelection('roleIds', role.Id)"
                  @change="onGroupSelectionChange('roleIds', role.Id, $event)"
                />
                <div class="group-dialog-selection-item__content">
                  <span class="group-dialog-selection-item__title">{{ role.Name }}</span>
                  <span class="group-dialog-selection-item__meta">{{ role.Description || t('Settings.NoDescription', '暂无描述') }}</span>
                </div>
              </label>
              <div v-if="filteredGroupRoles.length === 0" class="group-dialog-empty">
                {{ t('Settings.NoMatchingRoles', '没有匹配的角色') }}
              </div>
            </div>
          </section>

          <section v-if="canManageAccounts" class="group-dialog-panel">
            <div class="group-dialog-panel__header">
              <div>
                <h4 class="group-dialog-panel__title">{{ t('Settings.Users', '用户') }}</h4>
                <p class="group-dialog-panel__summary">
                  {{ t('Settings.SelectedCount', '已选择 {0} 项', groupForm.userIds.length) }}
                </p>
              </div>
            </div>
            <input
              v-model.trim="userSearchKeyword"
              type="text"
              class="ui-control ui-input group-dialog-panel__search"
              :placeholder="t('Settings.UserSearchPlaceholder', '搜索用户名')"
            />
            <div class="group-dialog-selection-list">
              <label v-for="user in filteredGroupUsers" :key="user.Id" class="group-dialog-selection-item">
                <input
                  type="checkbox"
                  :checked="hasGroupSelection('userIds', user.Id)"
                  @change="onGroupSelectionChange('userIds', user.Id, $event)"
                />
                <div class="group-dialog-selection-item__content">
                  <span class="group-dialog-selection-item__title">{{ user.Username }}</span>
                  <span class="group-dialog-selection-item__meta">
                    {{ user.Roles.map((role) => role.Name).join(' / ') || t('Settings.NoAssignedRole', '未分配角色') }}
                  </span>
                </div>
              </label>
              <div v-if="filteredGroupUsers.length === 0" class="group-dialog-empty">
                {{ t('Settings.NoMatchingUsers', '没有匹配的用户') }}
              </div>
            </div>
          </section>
        </div>

        <div v-if="groupManagementError" class="group-management-message group-management-message--error">
          {{ groupManagementError }}
        </div>
      </div>
      <div class="dialog-footer-grid dialog-footer-grid--group">
        <button class="primary" :disabled="groupManagementSaving" @click="saveGroupDialog">
          {{ groupManagementSaving ? t('Settings.Saving', '保存中...') : t('Settings.Save', '保存') }}
        </button>
        <button class="transparent" :disabled="groupManagementSaving" @click="closeGroupDialog">
          {{ t('Common.Cancel', '取消') }}
        </button>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import DialogOverlay from '../../../components/DialogOverlay.vue';
import { computed, onMounted, ref } from 'vue';
import SettingSection from '../../../components/SettingSection.vue';
import { useI18n } from '../../../composables/useI18n';
import { useDialog } from '../../../services/dialog';
import { hasPermission } from '../../../services/auth';
import { useNotification } from '../../../services/notification';
import { apiFetch, readApiErrorMessage, resolveApiErrorMessage } from '../../../utils/api';

interface DeviceGroupSummary {
  Id: number;
  Name: string;
  Description?: string;
  DeviceCount?: number;
  IsInternal?: boolean;
}

interface DeviceGroupItem extends DeviceGroupSummary {
  RoleCount?: number;
  UserCount?: number;
  CreatedAt?: string;
  UpdatedAt?: string;
}

interface SettingsDeviceItem {
  Id: number;
  Name?: string | null;
  Serial?: string | null;
  Status?: string | null;
  Groups?: DeviceGroupSummary[] | null;
}

interface SettingsRoleSummary {
  Id: number;
  Name: string;
  Description: string;
}

interface SettingsRoleItem {
  Id: number;
  Name: string;
  Description: string;
  IsInternal: boolean;
  Permissions: string[];
  DeviceGroups?: DeviceGroupSummary[] | null;
}

interface SettingsUserItem {
  Id: number;
  Username: string;
  IsActive: boolean;
  Roles: SettingsRoleSummary[];
  DirectDeviceGroups?: DeviceGroupSummary[] | null;
  EffectiveDeviceGroups?: DeviceGroupSummary[] | null;
  EffectiveDeviceCount?: number;
  EffectiveDeviceGroupCount?: number;
}

const { t } = useI18n();

const dialogService = useDialog();

const notifications = useNotification();

const canManageAccounts = computed(() => hasPermission('accounts.manage'));

const canManageDevices = computed(() => hasPermission('devices.manage'));

const showGroupDialog = ref(false);

const groupManagementLoading = ref(false);

const groupManagementSaving = ref(false);

const groupManagementError = ref('');

const deviceGroupItems = ref<DeviceGroupItem[]>([]);

const groupManagementDevices = ref<SettingsDeviceItem[]>([]);

const groupManagementUsers = ref<SettingsUserItem[]>([]);

const groupManagementRoles = ref<SettingsRoleItem[]>([]);

const isGroupManagementListExpanded = ref(false);

const groupSearchKeyword = ref('');

const deviceSearchKeyword = ref('');

const roleSearchKeyword = ref('');

const userSearchKeyword = ref('');

const groupDialogMode = ref<'create' | 'edit'>('create');

const editingGroupId = ref<number | null>(null);

const groupForm = ref({
  name: '',
  description: '',
  deviceIds: [] as number[],
  roleIds: [] as number[],
  userIds: [] as number[],
});

const canManageGroupSection = computed(() => canManageAccounts.value);

const filteredDeviceGroups = computed(() => {
  const keyword = groupSearchKeyword.value.trim().toLowerCase();
  if (!keyword) {
    return deviceGroupItems.value;
  }
  return deviceGroupItems.value.filter((group) => {
    const haystack = `${group.Name} ${group.Description || ''}`.toLowerCase();
    return haystack.includes(keyword);
  });
});

const filteredGroupDevices = computed(() => {
  const keyword = deviceSearchKeyword.value.trim().toLowerCase();
  if (!keyword) {
    return groupManagementDevices.value;
  }
  return groupManagementDevices.value.filter((device) => {
    const haystack = `${device.Name || ''} ${device.Serial || ''}`.toLowerCase();
    return haystack.includes(keyword);
  });
});

const filteredGroupRoles = computed(() => {
  const keyword = roleSearchKeyword.value.trim().toLowerCase();
  if (!keyword) {
    return groupManagementRoles.value;
  }
  return groupManagementRoles.value.filter((role) => {
    const haystack = `${role.Name} ${role.Description || ''}`.toLowerCase();
    return haystack.includes(keyword);
  });
});

const filteredGroupUsers = computed(() => {
  const keyword = userSearchKeyword.value.trim().toLowerCase();
  if (!keyword) {
    return groupManagementUsers.value;
  }
  return groupManagementUsers.value.filter((user) => {
    const haystack = `${user.Username}`.toLowerCase();
    return haystack.includes(keyword);
  });
});

const editingGroup = computed(() => {
  if (groupDialogMode.value !== 'edit' || editingGroupId.value === null) {
    return null;
  }
  return deviceGroupItems.value.find((group) => group.Id === editingGroupId.value) || null;
});

const isEditingInternalGroup = computed(() => editingGroup.value?.IsInternal === true);

function resetGroupForm() {
  editingGroupId.value = null;
  groupDialogMode.value = 'create';
  groupForm.value = {
    name: '',
    description: '',
    deviceIds: [],
    roleIds: [],
    userIds: [],
  };
  groupManagementError.value = '';
  deviceSearchKeyword.value = '';
  roleSearchKeyword.value = '';
  userSearchKeyword.value = '';
}

function openCreateGroupDialog() {
  resetGroupForm();
  showGroupDialog.value = true;
}

function toggleGroupManagementList() {
  isGroupManagementListExpanded.value = !isGroupManagementListExpanded.value;
}

function populateGroupFormFromGroup(group: DeviceGroupItem) {
  editingGroupId.value = group.Id;
  groupForm.value.name = group.Name;
  groupForm.value.description = group.Description || '';
  groupForm.value.deviceIds = group.IsInternal
    ? groupManagementDevices.value.map((device) => device.Id)
    : groupManagementDevices.value
      .filter((device) => Array.isArray(device.Groups) && device.Groups.some((item) => item.Id === group.Id))
      .map((device) => device.Id);
  groupForm.value.roleIds = groupManagementRoles.value
    .filter((role) => Array.isArray(role.DeviceGroups) && role.DeviceGroups.some((item) => item.Id === group.Id))
    .map((role) => role.Id);
  groupForm.value.userIds = groupManagementUsers.value
    .filter((user) => Array.isArray(user.DirectDeviceGroups) && user.DirectDeviceGroups.some((item) => item.Id === group.Id))
    .map((user) => user.Id);
}

async function openEditGroupDialog(group: DeviceGroupItem) {
  resetGroupForm();
  groupDialogMode.value = 'edit';

  await loadGroupManagementData();

  const latestGroup = deviceGroupItems.value.find((item) => item.Id === group.Id) || group;
  populateGroupFormFromGroup(latestGroup);
  showGroupDialog.value = true;
}

function closeGroupDialog() {
  showGroupDialog.value = false;
  resetGroupForm();
}

function toggleGroupFormSelection(collection: 'deviceIds' | 'roleIds' | 'userIds', id: number, checked: boolean) {
  const next = new Set(groupForm.value[collection]);
  if (checked) {
    next.add(id);
  } else {
    next.delete(id);
  }
  groupForm.value[collection] = [...next];
}

function onGroupSelectionChange(collection: 'deviceIds' | 'roleIds' | 'userIds', id: number, event: Event) {
  toggleGroupFormSelection(collection, id, (event.target as HTMLInputElement).checked);
}

function hasGroupSelection(collection: 'deviceIds' | 'roleIds' | 'userIds', id: number) {
  return groupForm.value[collection].includes(id);
}

async function loadGroupManagementData() {
  return loadGroupManagementDataWithOptions();
}

async function loadGroupManagementDataWithOptions(options?: { includeDevices?: boolean; includeAccounts?: boolean }) {
  if (!canManageGroupSection.value) {
    return;
  }

  groupManagementLoading.value = true;
  groupManagementError.value = '';

  try {
    const includeDevices = (options?.includeDevices ?? true) && canManageDevices.value && hasPermission('devices.view');
    const includeAccounts = (options?.includeAccounts ?? true) && canManageAccounts.value;
    const [groupsResponse, devicesResponse, accountsResponse] = await Promise.all([
      apiFetch('/api/device-groups'),
      includeDevices ? apiFetch('/api/devices') : Promise.resolve(null),
      includeAccounts ? apiFetch('/api/accounts/users') : Promise.resolve(null),
    ]);

    if (!groupsResponse.ok) {
      throw new Error(await readApiErrorMessage(groupsResponse, t('Settings.LoadFailed', '加载失败')));
    }

    const groupsPayload = await groupsResponse.json() as { items?: DeviceGroupItem[] };
    deviceGroupItems.value = groupsPayload.items || [];

    if (devicesResponse) {
      if (!devicesResponse.ok) {
        throw new Error(await readApiErrorMessage(devicesResponse, t('Settings.LoadFailed', '加载失败')));
      }
      groupManagementDevices.value = await devicesResponse.json() as SettingsDeviceItem[];
    } else if (includeDevices) {
      groupManagementDevices.value = [];
    }

    if (accountsResponse) {
      if (!accountsResponse.ok) {
        throw new Error(await readApiErrorMessage(accountsResponse, t('Settings.LoadFailed', '加载失败')));
      }
      const accountsPayload = await accountsResponse.json() as { users?: SettingsUserItem[]; roles?: SettingsRoleItem[] };
      groupManagementUsers.value = accountsPayload.users || [];
      groupManagementRoles.value = accountsPayload.roles || [];
    } else if (includeAccounts) {
      groupManagementUsers.value = [];
      groupManagementRoles.value = [];
    }
  } catch (error) {
    groupManagementError.value = error instanceof Error ? error.message : t('Settings.LoadFailed', '加载失败');
  } finally {
    groupManagementLoading.value = false;
  }
}

async function refreshGroupManagementList() {
  await loadGroupManagementDataWithOptions({ includeDevices: false, includeAccounts: false });
}

async function saveDeviceGroupAssignments(groupId: number) {
  if (!canManageDevices.value) {
    return;
  }

  for (const device of groupManagementDevices.value) {
    const currentGroupIds = new Set((device.Groups || []).map((item) => item.Id));
    const shouldInclude = groupForm.value.deviceIds.includes(device.Id);

    if (shouldInclude) {
      currentGroupIds.add(groupId);
    } else {
      currentGroupIds.delete(groupId);
    }

    const nextGroupIds = [...currentGroupIds].sort((left, right) => left - right);
    const currentNormalized = [...new Set((device.Groups || []).map((item) => item.Id))].sort((left, right) => left - right);
    if (JSON.stringify(nextGroupIds) === JSON.stringify(currentNormalized)) {
      continue;
    }

    const response = await apiFetch(`/api/devices/${device.Id}/groups`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupIds: nextGroupIds })
    });
    if (!response.ok) {
      throw new Error(await readApiErrorMessage(response, t('Settings.SaveFailed', '保存失败')));
    }
  }
}

async function saveRoleGroupAssignments(groupId: number) {
  if (!canManageAccounts.value) {
    return;
  }

  for (const role of groupManagementRoles.value) {
    const currentGroupIds = new Set((role.DeviceGroups || []).map((item) => item.Id));
    const shouldInclude = groupForm.value.roleIds.includes(role.Id);

    if (shouldInclude) {
      currentGroupIds.add(groupId);
    } else {
      currentGroupIds.delete(groupId);
    }

    const nextGroupIds = [...currentGroupIds].sort((left, right) => left - right);
    const currentNormalized = [...new Set((role.DeviceGroups || []).map((item) => item.Id))].sort((left, right) => left - right);
    if (JSON.stringify(nextGroupIds) === JSON.stringify(currentNormalized)) {
      continue;
    }

    const response = await apiFetch(`/api/accounts/roles/${role.Id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: role.Name,
        description: role.Description,
        permissions: role.Permissions,
        deviceGroupIds: nextGroupIds,
      })
    });
    if (!response.ok) {
      throw new Error(await readApiErrorMessage(response, t('Settings.SaveFailed', '保存失败')));
    }
  }
}

async function saveUserGroupAssignments(groupId: number) {
  if (!canManageAccounts.value) {
    return;
  }

  for (const user of groupManagementUsers.value) {
    const currentGroupIds = new Set((user.DirectDeviceGroups || []).map((item) => item.Id));
    const shouldInclude = groupForm.value.userIds.includes(user.Id);

    if (shouldInclude) {
      currentGroupIds.add(groupId);
    } else {
      currentGroupIds.delete(groupId);
    }

    const nextGroupIds = [...currentGroupIds].sort((left, right) => left - right);
    const currentNormalized = [...new Set((user.DirectDeviceGroups || []).map((item) => item.Id))].sort((left, right) => left - right);
    if (JSON.stringify(nextGroupIds) === JSON.stringify(currentNormalized)) {
      continue;
    }

    const response = await apiFetch(`/api/accounts/users/${user.Id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: user.Username,
        isActive: user.IsActive,
        roleIds: user.Roles.map((role) => role.Id),
        deviceGroupIds: nextGroupIds,
      })
    });
    if (!response.ok) {
      throw new Error(await readApiErrorMessage(response, t('Settings.SaveFailed', '保存失败')));
    }
  }
}

async function saveGroupDialog() {
  const name = groupForm.value.name.trim();
  if (!isEditingInternalGroup.value && !name) {
    groupManagementError.value = t('Settings.GroupNameRequired', '分组名称不能为空');
    return;
  }

  groupManagementSaving.value = true;
  groupManagementError.value = '';

  try {
    let groupId = editingGroupId.value;

    if (groupDialogMode.value === 'create') {
      const response = await apiFetch('/api/device-groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: groupForm.value.description.trim(),
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(resolveApiErrorMessage(payload, t('Settings.SaveFailed', '保存失败')));
      }
      groupId = payload?.group?.Id ?? null;
    } else if (groupId && !isEditingInternalGroup.value) {
      const response = await apiFetch(`/api/device-groups/${groupId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description: groupForm.value.description.trim(),
        })
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(resolveApiErrorMessage(payload, t('Settings.SaveFailed', '保存失败')));
      }
    }

    if (!groupId) {
      throw new Error(t('Settings.SaveFailed', '保存失败'));
    }

    if (!isEditingInternalGroup.value) {
      await saveDeviceGroupAssignments(groupId);
    }
    await saveRoleGroupAssignments(groupId);
    await saveUserGroupAssignments(groupId);

    notifications.show({
      type: 'success',
      title: t('Settings.SaveSuccess', '保存成功'),
      message: groupDialogMode.value === 'create'
        ? t('Settings.GroupCreateSuccess', '设备分组已创建')
        : t('Settings.GroupSaveSuccess', '设备分组已更新')
    });

    closeGroupDialog();
    await loadGroupManagementData();
  } catch (error) {
    groupManagementError.value = error instanceof Error ? error.message : t('Settings.SaveFailed', '保存失败');
  } finally {
    groupManagementSaving.value = false;
  }
}

async function deleteDeviceGroup(group: DeviceGroupItem) {
  if (group.IsInternal) {
    return;
  }

  const confirmed = await dialogService.confirm(
    t('Settings.DeleteDeviceGroupTitle', '删除设备分组'),
    t('Settings.GroupDeleteConfirm', '确定要删除这个分组吗？'),
    t('Common.Delete', '删除'),
    t('Common.Cancel', '取消')
  );
  if (!confirmed) {
    return;
  }

  try {
    const response = await apiFetch(`/api/device-groups/${group.Id}`, {
      method: 'DELETE'
    });
    if (!response.ok) {
      throw new Error(await readApiErrorMessage(response, t('Settings.SaveFailed', '保存失败')));
    }

    notifications.show({
      type: 'success',
      title: t('Settings.SaveSuccess', '保存成功'),
      message: t('Settings.GroupDeleteSuccess', '设备分组已删除')
    });
    await loadGroupManagementData();
  } catch (error) {
    groupManagementError.value = error instanceof Error ? error.message : t('Settings.SaveFailed', '保存失败');
  }
}

onMounted(() => {
  if (canManageGroupSection.value) void loadGroupManagementData();
});
</script>

<style scoped>
.group-management-toolbar-card {
  margin-bottom: 16px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.03));
}

.group-management-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
}

.group-management-toolbar__search {
  flex: 1 1 280px;
}

.group-management-toolbar__actions {
  display: flex;
  gap: 12px;
}

.group-management-message {
  padding: 16px;
  border-radius: 10px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.03));
  color: var(--fluent-text-secondary);
  font-size: 14px;
}

.group-management-message--error {
  border-color: var(--fluent-status-danger-stroke);
  background: var(--fluent-status-danger-fill);
  color: var(--fluent-status-danger);
}

.group-management-list {
  display: grid;
  gap: 16px;
}

.group-management-section {
  border-radius: 12px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.03));
  overflow: hidden;
}

.group-management-section__header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  cursor: pointer;
  user-select: none;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.028));
  box-shadow: inset 0 -1px 0 transparent;
  transition: background 0.2s ease, box-shadow 0.2s ease, padding 0.24s ease;
}

.group-management-section__header.expanded {
  padding: 12px 16px;
  box-shadow: inset 0 -1px 0 var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
}

.group-management-section__header:hover {
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.058), rgba(255, 255, 255, 0.036));
}

.group-management-section__title {
  font-size: 14px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  display: inline-flex;
  align-items: center;
}

.group-management-section__summary {
  font-size: 13px;
  color: var(--fluent-text-secondary);
  flex: 1;
  min-width: 0;
}

.group-management-section__chevron {
  color: var(--fluent-text-secondary);
  transition: transform 0.28s ease;
  display: block;
  flex-shrink: 0;
}

.group-management-section__chevron.expanded {
  transform: rotate(180deg);
}

.group-management-section__body {
  display: grid;
  grid-template-rows: 0fr;
  overflow: hidden;
  transition: grid-template-rows 0.28s ease;
}

.group-management-section__body.expanded {
  grid-template-rows: 1fr;
}

.group-management-section__body .group-management-list {
  min-height: 0;
  overflow: hidden;
  padding: 0 16px;
  transition: padding 0.25s ease;
}

.group-management-section__body.expanded .group-management-list {
  padding: 16px;
}

.group-card {
  padding: 18px 20px;
  border-radius: 12px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.03));
}

.group-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.group-card__title-wrap {
  min-width: 0;
}

.group-card__title-line {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.group-card__title {
  margin: 0;
  font-size: 18px;
  color: var(--fluent-text-primary);
}

.group-card__badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--fluent-status-info-fill);
  color: var(--fluent-status-info);
  border: 1px solid var(--fluent-status-info-stroke);
  font-size: 12px;
  font-weight: 600;
}

.group-card__description {
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.6;
  color: var(--fluent-text-secondary);
}

.group-card__description--muted {
  opacity: 0.72;
}

.group-card__hint {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--fluent-text-secondary);
}

.group-card__actions {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}

.group-card__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 16px;
}

.group-card__metric {
  min-width: 110px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--fluent-bg-solid);
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
}

.group-card__metric-label {
  display: block;
  font-size: 12px;
  color: var(--fluent-text-secondary);
}

.group-card__metric-value {
  display: block;
  margin-top: 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--fluent-text-primary);
}

.dialog--wide {
  width: min(1100px, calc(100vw - 32px));
}

.dialog-content--group {
  max-height: min(70vh, 880px);
  overflow-y: auto;
}

.dialog-footer-grid--group {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.group-dialog-form {
  display: grid;
  gap: 12px;
}

.group-dialog-form__label {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.group-dialog-form__hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--fluent-text-secondary);
}

.group-dialog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
  margin-top: 20px;
}

.group-dialog-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: 12px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-control-fill-default, rgba(255, 255, 255, 0.03));
  padding: 14px;
}

.group-dialog-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.group-dialog-panel__title {
  margin: 0;
  font-size: 15px;
  color: var(--fluent-text-primary);
}

.group-dialog-panel__summary {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--fluent-text-secondary);
}

.group-dialog-static-note {
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  border-radius: 10px;
  border: 1px dashed var(--fluent-stroke-default, rgba(255, 255, 255, 0.12));
  background: rgba(255, 255, 255, 0.02);
  color: var(--fluent-text-secondary);
  font-size: 13px;
  line-height: 1.6;
  text-align: center;
}

.group-dialog-panel__search {
  margin-bottom: 12px;
}

.group-dialog-selection-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 220px;
  max-height: 320px;
  overflow-y: auto;
}

.group-dialog-selection-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--fluent-stroke-default, rgba(255, 255, 255, 0.08));
  background: var(--fluent-bg-solid);
  cursor: pointer;
}

.group-dialog-selection-item input {
  margin-top: 2px;
}

.group-dialog-selection-item__content {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.group-dialog-selection-item__title {
  font-size: 14px;
  color: var(--fluent-text-primary);
  word-break: break-word;
}

.group-dialog-selection-item__meta {
  margin-top: 4px;
  font-size: 12px;
  color: var(--fluent-text-secondary);
  word-break: break-word;
}

.group-dialog-empty {
  padding: 20px 12px;
  text-align: center;
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

@media (max-width: 900px) {

  .group-card__header {
    flex-direction: column;
  }

  .group-card__actions,
  .group-management-toolbar__actions {
    width: 100%;
  }

  .group-card__actions .ui-button,
  .group-management-toolbar__actions .ui-button {
    flex: 1;
  }

  .dialog-footer-grid--group {
    grid-template-columns: 1fr;
  }
}
</style>
