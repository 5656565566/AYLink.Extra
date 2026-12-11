<template>
  <div class="input-mapping-page">
    <div class="input-mapping-header">
      <div class="input-mapping-title-row">
        <button class="transparent icon-btn input-mapping-back-btn" @click="goBack">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M10.5 3.5L6 8L10.5 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <span>{{ t('Common.Back', '返回') }}</span>
        </button>
        <label class="search-box">
          <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M7.25 12.5C10.1495 12.5 12.5 10.1495 12.5 7.25C12.5 4.35051 10.1495 2 7.25 2C4.35051 2 2 4.35051 2 7.25C2 10.1495 4.35051 12.5 7.25 12.5Z" stroke="currentColor" stroke-width="1.4"/>
            <path d="M11 11L14 14" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
          <input :value="searchKeyword" type="search" :placeholder="t('InputMapping.SearchPlaceholder', '搜索名称、包名或备注')" @input="updateSearchKeyword" />
        </label>
        <div class="input-mapping-actions">
          <button class="fluent-btn" @click="triggerImport">{{ t('InputMapping.ImportProfile', '导入方案') }}</button>
          <button class="fluent-btn primary" @click="createSampleProfile">{{ t('InputMapping.CreateProfile', '新增方案') }}</button>
          <input ref="fileInput" class="hidden-file-input" type="file" accept="application/json,.json,.aylink-input-map.json" @change="handleImportFile" />
        </div>
      </div>
    </div>

    <div class="input-mapping-table-shell">
      <div class="input-mapping-table-header">
        <div>{{ t('InputMapping.ProfileName', '名称') }}</div>
        <div>{{ t('InputMapping.PackageName', '包名') }}</div>
        <div>{{ t('InputMapping.Author', '作者') }}</div>
        <div>{{ t('InputMapping.UpdatedAt', '更新时间') }}</div>
        <div>{{ t('HomeView.Actions', '操作') }}</div>
      </div>

      <div v-if="pagedProfiles.length === 0" class="input-mapping-empty">
        {{ profiles.length === 0 ? t('InputMapping.EmptyProfiles', '暂无按键映射方案') : t('InputMapping.NoSearchResults', '没有匹配的方案') }}
      </div>

      <div v-else class="input-mapping-table-body">
        <div v-for="profile in pagedProfiles" :key="profile.id" class="input-mapping-table-row" :class="{ active: isInputMappingEnabled && profile.id === activeProfileId }">
          <div class="profile-main-cell">
            <span class="profile-name">{{ profile.name }}</span>
            <span v-if="profile.description" class="profile-description">{{ profile.description }}</span>
          </div>
          <div class="profile-muted">{{ profile.packageName || '-' }}</div>
          <div class="profile-muted">{{ profile.author || '-' }}</div>
          <div class="profile-muted">{{ formatUpdatedAt(profile) }}</div>
          <div class="row-actions">
            <button
              v-if="isSelectionControlsVisible"
              class="icon-action-btn"
              :class="{ 'is-active': isInputMappingEnabled && profile.id === activeProfileId }"
              :disabled="isInputMappingEnabled && profile.id === activeProfileId"
              :title="isInputMappingEnabled && profile.id === activeProfileId ? t('InputMapping.Selected', '已选择') : t('InputMapping.Select', '选择')"
              @click="setActiveProfile(profile.id)"
            >
              <CheckmarkCircle20Regular />
            </button>
            <button class="icon-action-btn" :title="t('InputMapping.EditProfileInfo', '编辑信息')" @click="openProfileInfoDialog(profile)">
              <Edit20Regular />
            </button>
            <button class="icon-action-btn" :title="t('InputMapping.ExportJson', '导出')" @click="exportProfile(profile)">
              <ArrowDownload20Regular />
            </button>
            <button class="icon-action-btn danger" :title="t('Common.Delete', '删除')" @click="deleteProfile(profile)">
              <Delete20Regular />
            </button>
          </div>
        </div>
      </div>

      <div class="input-mapping-pagination">
        <span>{{ t('InputMapping.TotalProfiles', '共 {0} 个方案', filteredProfiles.length) }}</span>
        <label>
          {{ t('InputMapping.PageSize', '每页') }}
          <select :value="pageSize" @change="updatePageSize">
            <option v-for="size in pageSizeOptions" :key="size" :value="size">{{ size }}</option>
          </select>
        </label>
        <button class="fluent-btn compact" :disabled="pageIndex <= 1" @click="previousPage">{{ t('Common.Previous', '上一页') }}</button>
        <span>{{ pageIndex }} / {{ totalPages }}</span>
        <button class="fluent-btn compact" :disabled="pageIndex >= totalPages" @click="nextPage">{{ t('Common.Next', '下一页') }}</button>
      </div>
    </div>

    <DialogOverlay v-if="isProfileInfoDialogVisible" class="profile-info-dialog-backdrop" @click.self="closeProfileInfoDialog">
      <div class="profile-info-dialog">
        <div class="profile-info-dialog__header">
          <div class="profile-info-dialog__title">{{ t('InputMapping.EditProfileInfo', '编辑信息') }}</div>
          <button type="button" class="profile-info-dialog__close" @click="closeProfileInfoDialog">
            <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
        </div>
        <div class="profile-info-dialog__body">
          <label>
            <span>{{ t('InputMapping.ProfileName', '名称') }}</span>
            <input v-model="profileInfoForm.name" type="text" maxlength="40" />
          </label>
          <label>
            <span>{{ t('InputMapping.Author', '作者') }}</span>
            <input v-model="profileInfoForm.author" type="text" maxlength="32" />
          </label>
          <label>
            <span>{{ t('InputMapping.PackageName', '包名') }}</span>
            <input v-model="profileInfoForm.packageName" type="text" maxlength="120" />
          </label>
          <label>
            <span>{{ t('Common.Description', '说明') }}</span>
            <textarea v-model="profileInfoForm.description" maxlength="160" rows="3" />
          </label>
        </div>
        <div class="profile-info-dialog__footer">
          <button type="button" class="fluent-btn" @click="closeProfileInfoDialog">{{ t('Common.Cancel', '取消') }}</button>
          <button type="button" class="fluent-btn primary" @click="saveProfileInfo">{{ t('Common.Save', '保存') }}</button>
        </div>
      </div>
    </DialogOverlay>
  </div>
</template>

<script setup lang="ts">
import DialogOverlay from '../components/DialogOverlay.vue';
import { computed, onActivated, onMounted, ref } from 'vue';
import {
  ArrowDownload20Regular,
  CheckmarkCircle20Regular,
  Delete20Regular,
  Edit20Regular
} from '@vicons/fluent';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from '../composables/useI18n';
import { useDialog } from '../services/dialog';
import { useNotification } from '../services/notification';
import {
  type InputMappingProfile,
  type InputMappingProfileSummary
} from '../features/inputMapping/inputMappingSchema';
import { createLocalInputMappingProfileStore } from '../features/inputMapping/inputMappingProfileStore';
import { getInputMappingTabState, setInputMappingTabState } from '../features/inputMapping/inputMappingTabState';
import { normalizePackageName, sanitizeDownloadFileName } from '../lib/input/normalize';

const PAGE_SIZE_OPTIONS = [10, 20, 50];

defineOptions({ name: 'InputMappingProfilesView' });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const dialogService = useDialog();
const notifications = useNotification();
const store = createLocalInputMappingProfileStore();

const profiles = ref<InputMappingProfileSummary[]>([]);
const searchKeyword = ref('');
const pageIndex = ref(1);
const pageSize = ref(10);
const activeProfileId = ref('');
const isInputMappingEnabled = ref(false);
const fileInput = ref<HTMLInputElement | null>(null);
const editingProfile = ref<InputMappingProfile | null>(null);
const isProfileInfoDialogVisible = ref(false);
const profileInfoForm = ref({
  name: '',
  author: '',
  packageName: '',
  description: ''
});

const normalizedKeyword = computed(() => searchKeyword.value.trim().toLowerCase());
const isSelectionControlsVisible = computed(() => route.query.mode !== 'manage');
const routeAppPackageName = computed(() => typeof route.query.appPackage === 'string' ? route.query.appPackage.trim() : '');
const routeInputMappingTabKey = computed(() => typeof route.query.inputMappingTabKey === 'string' ? route.query.inputMappingTabKey.trim() : '');

const syncActiveStateFromTab = () => {
  const tabState = getInputMappingTabState(routeInputMappingTabKey.value);
  activeProfileId.value = tabState.activeProfileId;
  isInputMappingEnabled.value = tabState.enabled;
};

const filteredProfiles = computed(() => {
  const keyword = normalizedKeyword.value;
  if (!keyword) {
    return profiles.value;
  }

  return profiles.value.filter((profile) => [
    profile.name,
    profile.author,
    profile.description,
    profile.packageName
  ].some((value) => String(value || '').toLowerCase().includes(keyword)));
});

const totalPages = computed(() => Math.max(1, Math.ceil(filteredProfiles.value.length / pageSize.value)));

const pagedProfiles = computed(() => {
  const start = (pageIndex.value - 1) * pageSize.value;
  return filteredProfiles.value.slice(start, start + pageSize.value);
});

const refreshProfiles = async () => {
  syncActiveStateFromTab();
  profiles.value = await store.list();
  if (activeProfileId.value && !profiles.value.some((profile) => profile.id === activeProfileId.value)) {
    activeProfileId.value = '';
    persistActiveState();
  }
  if (pageIndex.value > totalPages.value) {
    pageIndex.value = totalPages.value;
  }
};

const persistActiveState = () => {
  setInputMappingTabState(routeInputMappingTabKey.value, {
    activeProfileId: activeProfileId.value,
    enabled: isInputMappingEnabled.value
  });
};

const setActiveProfile = (profileId: string) => {
  activeProfileId.value = profileId;
  isInputMappingEnabled.value = true;
  persistActiveState();
  notifications.show({
    type: 'success',
    title: t('InputMapping.ActiveProfileChanged', '已选择按键映射方案'),
    message: profiles.value.find((profile) => profile.id === profileId)?.name || profileId
  });
};

const createSampleProfile = async () => {
  await router.push({
    name: 'screencast',
    query: {
      ...(routeAppPackageName.value ? { appPackage: routeAppPackageName.value } : {}),
      ...(routeInputMappingTabKey.value ? { inputMappingTabKey: routeInputMappingTabKey.value } : {}),
      inputMappingNew: '1',
      inputMappingEdit: '1'
    }
  });
};

const openProfileInfoDialog = async (profile: InputMappingProfileSummary) => {
  const fullProfile = await store.get(profile.id);
  if (!fullProfile) {
    notifications.show({
      type: 'error',
      title: t('InputMapping.ProfileNotFound', '方案不存在'),
      message: profile.name
    });
    await refreshProfiles();
    return;
  }

  editingProfile.value = fullProfile;
  profileInfoForm.value = {
    name: fullProfile.name,
    author: fullProfile.author || '',
    packageName: fullProfile.target.packageName || '',
    description: fullProfile.description || ''
  };
  isProfileInfoDialogVisible.value = true;
};

const closeProfileInfoDialog = () => {
  isProfileInfoDialogVisible.value = false;
  editingProfile.value = null;
};

const saveProfileInfo = async () => {
  const profile = editingProfile.value;
  if (!profile) {
    return;
  }

  const name = profileInfoForm.value.name.trim();
  if (!name) {
    notifications.show({
      type: 'warning',
      title: t('InputMapping.ProfileNameRequired', '请填写方案名称'),
      message: t('InputMapping.ProfileNameRequiredMessage', '保存按键映射方案前需要填写名称。')
    });
    return;
  }

  const nextProfile: InputMappingProfile = {
    ...profile,
    name,
    author: profileInfoForm.value.author.trim(),
    description: profileInfoForm.value.description.trim(),
    target: {
      ...profile.target,
      packageName: normalizePackageName(profileInfoForm.value.packageName)
    }
  };

  await store.save(nextProfile);
  closeProfileInfoDialog();
  await refreshProfiles();
  notifications.show({
    type: 'success',
    title: t('InputMapping.SaveSuccess', '保存成功'),
    message: nextProfile.name
  });
};

const deleteProfile = async (profile: InputMappingProfileSummary) => {
  const confirmed = await dialogService.confirm(
    t('InputMapping.DeleteProfile', '删除方案'),
    t(
      'InputMapping.DeleteProfileConfirm',
      '确定删除按键映射方案“{0}”吗？此操作不可恢复。',
      profile.name
    ),
    t('Common.Delete', '删除'),
    t('Common.Cancel', '取消')
  );
  if (!confirmed) {
    return;
  }

  await store.remove(profile.id);
  if (activeProfileId.value === profile.id) {
    activeProfileId.value = '';
    isInputMappingEnabled.value = false;
    persistActiveState();
  }
  await refreshProfiles();
  notifications.show({
    type: 'success',
    title: t('InputMapping.DeleteSuccess', '删除成功'),
    message: profile.name
  });
};

const exportProfile = async (profile: InputMappingProfileSummary) => {
  const fullProfile = await store.get(profile.id);
  if (!fullProfile) return;

  const content = store.export(fullProfile);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeDownloadFileName(`${fullProfile.name || fullProfile.id}.json`, `${fullProfile.id}.json`);
  link.click();
  URL.revokeObjectURL(url);
};

const triggerImport = () => {
  fileInput.value?.click();
};

const handleImportFile = async (event: Event) => {
  const input = event.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  if (!file) return;

  try {
    const content = await file.text();
    const profile = await store.import(content);
    await store.save(profile);
    await refreshProfiles();
    if (isSelectionControlsVisible.value) {
      setActiveProfile(profile.id);
    }
    notifications.show({
      type: 'success',
      title: t('InputMapping.ImportSuccess', '导入成功'),
      message: profile.name
    });
  } catch (error) {
    notifications.show({
      type: 'error',
      title: t('InputMapping.ImportFailed', '导入失败'),
      message: error instanceof Error ? error.message : t('InputMapping.ImportFailed', '导入失败')
    });
  } finally {
    if (input) {
      input.value = '';
    }
  }
};

const formatUpdatedAt = (profile: InputMappingProfileSummary) => {
  if (!profile.updatedAt) return '-';
  return new Date(profile.updatedAt).toLocaleString();
};

const updateSearchKeyword = (event: Event) => {
  searchKeyword.value = (event.target as HTMLInputElement | null)?.value ?? '';
  pageIndex.value = 1;
};

const updatePageSize = (event: Event) => {
  const nextPageSize = Number((event.target as HTMLSelectElement | null)?.value || 10);
  pageSize.value = PAGE_SIZE_OPTIONS.includes(nextPageSize) ? nextPageSize : 10;
  pageIndex.value = 1;
};

const previousPage = () => {
  pageIndex.value = Math.max(1, pageIndex.value - 1);
};

const nextPage = () => {
  pageIndex.value = Math.min(totalPages.value, pageIndex.value + 1);
};

const goBack = () => {
  if (route.query.mode === 'manage') {
    void router.push({ name: 'settings' });
    return;
  }

  void router.push({
    name: 'screencast',
    query: {
      ...(routeAppPackageName.value ? { appPackage: routeAppPackageName.value } : {}),
      ...(routeInputMappingTabKey.value ? { inputMappingTabKey: routeInputMappingTabKey.value } : {})
    }
  });
};

onMounted(refreshProfiles);
onActivated(refreshProfiles);
const pageSizeOptions = PAGE_SIZE_OPTIONS;
</script>

<style scoped>
.input-mapping-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.input-mapping-header {
  padding: 16px 24px 14px;
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.input-mapping-title-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 18px;
}

.input-mapping-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
}

.input-mapping-actions,
.row-actions,
.input-mapping-pagination {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-box {
  width: min(340px, 38vw);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-secondary);
}

.search-box svg {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}

.search-box input {
  min-width: 0;
  flex: 1;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--fluent-text-primary);
  font-size: 13px;
}

.input-mapping-table-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.input-mapping-table-header,
.input-mapping-table-row {
  display: grid;
  grid-template-columns: minmax(220px, 1.4fr) minmax(120px, 0.9fr) 120px 180px 180px;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
}

.input-mapping-table-header {
  font-size: 13px;
  font-weight: 600;
  color: var(--fluent-text-primary);
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.input-mapping-table-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

.input-mapping-table-row {
  position: relative;
  min-height: 62px;
  border-bottom: 1px solid color-mix(in srgb, var(--fluent-stroke-default) 72%, transparent);
}

.input-mapping-table-row:hover,
.input-mapping-table-row.active {
  background: var(--fluent-control-fill-secondary);
}

.input-mapping-table-row.active {
  box-shadow: none;
}

.input-mapping-table-row.active::before {
  content: '';
  position: absolute;
  left: 12px;
  top: 50%;
  width: 3px;
  height: 28px;
  border-radius: 999px;
  background: var(--fluent-accent-default);
  transform: translateY(-50%);
}

.profile-main-cell {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.profile-name {
  color: var(--fluent-text-primary);
  font-size: 14px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-description,
.profile-muted {
  color: var(--fluent-text-secondary);
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.input-mapping-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--fluent-text-secondary);
  font-size: 14px;
}

.input-mapping-pagination {
  justify-content: flex-end;
  padding: 12px 24px;
  color: var(--fluent-text-secondary);
  font-size: 13px;
  border-top: 1px solid var(--fluent-stroke-default);
}

.input-mapping-pagination select {
  margin-left: 6px;
}

.hidden-file-input {
  display: none;
}

.fluent-btn {
  min-height: 32px;
  min-width: 72px;
  padding: 6px 12px;
  border-radius: 6px;
  border: 1px solid var(--fluent-stroke-default);
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font-size: 13px;
  cursor: pointer;
}

.fluent-btn:hover:not(:disabled) {
  background: var(--fluent-control-fill-secondary);
}

.fluent-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.fluent-btn.primary {
  background: var(--fluent-accent-default);
  border-color: var(--fluent-accent-default);
  color: #fff;
}

.fluent-btn.compact {
  min-width: 58px;
  min-height: 28px;
  padding: 4px 10px;
}

.fluent-btn.danger {
  color: var(--fluent-status-danger);
}

.icon-action-btn {
  width: 32px;
  height: 32px;
  min-width: 32px;
  padding: 0;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  cursor: pointer;
}

.icon-action-btn:hover:not(:disabled) {
  background: var(--fluent-control-fill-secondary);
}

.icon-action-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.icon-action-btn svg {
  width: 18px;
  height: 18px;
}

.icon-action-btn.is-active {
  color: var(--fluent-accent-default);
  border-color: color-mix(in srgb, var(--fluent-accent-default) 56%, var(--fluent-stroke-default));
}

.icon-action-btn.is-active:disabled {
  opacity: 1;
  color: var(--fluent-accent-default);
  border-color: color-mix(in srgb, var(--fluent-accent-default) 56%, var(--fluent-stroke-default));
  background: color-mix(in srgb, var(--fluent-accent-default) 10%, var(--fluent-control-fill-default));
}

.icon-action-btn.danger {
  color: var(--fluent-status-danger);
}

.profile-info-dialog-backdrop {
  z-index: 80;
  padding: 24px;
  background: var(--fluent-overlay-editor);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.profile-info-dialog {
  width: min(420px, calc(100vw - 40px));
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 8px;
  background: var(--fluent-bg-layer);
  color: var(--fluent-text-primary);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.32);
}

.profile-info-dialog__header,
.profile-info-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
}

.profile-info-dialog__header {
  border-bottom: 1px solid var(--fluent-stroke-default);
}

.profile-info-dialog__title {
  font-size: 14px;
  font-weight: 600;
}

.profile-info-dialog__close {
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  color: var(--fluent-text-secondary);
  cursor: pointer;
}

.profile-info-dialog__close:hover {
  background: var(--fluent-control-fill-secondary);
  color: var(--fluent-text-primary);
}

.profile-info-dialog__close svg {
  width: 16px;
  height: 16px;
}

.profile-info-dialog__body {
  display: grid;
  gap: 12px;
  padding: 16px;
}

.profile-info-dialog__body label {
  display: grid;
  gap: 6px;
  color: var(--fluent-text-secondary);
  font-size: 12px;
}

.profile-info-dialog__body input,
.profile-info-dialog__body textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 6px;
  padding: 8px 10px;
  background: var(--fluent-control-fill-default);
  color: var(--fluent-text-primary);
  font: inherit;
}

.profile-info-dialog__body textarea {
  min-height: 76px;
  resize: vertical;
}

.profile-info-dialog__body input:focus,
.profile-info-dialog__body textarea:focus {
  outline: none;
  border-color: var(--fluent-accent-default);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--fluent-accent-default) 18%, transparent);
}

.profile-info-dialog__footer {
  justify-content: flex-end;
  border-top: 1px solid var(--fluent-stroke-default);
}

@media (max-width: 1120px) {
  .input-mapping-table-header,
  .input-mapping-table-row {
    grid-template-columns: minmax(220px, 1fr) 110px 110px 150px 180px;
  }

  .row-actions {
    flex-wrap: wrap;
  }
}

@media (max-width: 820px) {
  .input-mapping-title-row {
    display: flex;
    flex-direction: column;
    align-items: stretch;
  }

  .search-box {
    width: auto;
  }

  .input-mapping-table-shell {
    overflow-x: auto;
  }

  .input-mapping-table-header,
  .input-mapping-table-row {
    min-width: 960px;
  }
}
</style>
