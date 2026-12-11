<template>
  <DialogOverlay class="dialog-backdrop" @click="emit('close')">
    <div class="app-info-dialog" @click.stop>
      <div class="app-info-dialog__header">
        <div>
          <div class="app-info-dialog__title">{{ state.info?.packageName || t('AppPage.ActionInfo', '应用信息') }}</div>
          <div class="app-info-dialog__subtitle">{{ state.appName }}</div>
        </div>
        <button class="icon-button" type="button" @click="emit('close')" aria-label="Close">
          <svg viewBox="0 0 16 16" fill="none">
            <path d="M4 4L12 12M12 4L4 12" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      <div v-if="state.loading" class="app-info-dialog__loading">
        <div class="spinner"></div>
        <span>{{ t('AppPage.LoadingAppInfo', '正在加载应用信息...') }}</span>
      </div>
      <div v-else-if="state.info" class="app-info-grid">
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.PackageNameHeader', '包名') }}</span>
          <span class="app-info-value">{{ state.info.packageName || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.VersionName', '版本名称') }}</span>
          <span class="app-info-value">{{ state.info.versionName || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.VersionCode', '版本号') }}</span>
          <span class="app-info-value">{{ state.info.versionCode || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.FirstInstallTime', '首次安装时间') }}</span>
          <span class="app-info-value">{{ state.info.firstInstallTime || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.LastUpdateTime', '最后更新时间') }}</span>
          <span class="app-info-value">{{ state.info.lastUpdateTime || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.InstallerPackage', '安装来源包名') }}</span>
          <span class="app-info-value">{{ state.info.installerPackageName || '-' }}</span>
        </div>
        <div class="app-info-row">
          <span class="app-info-label">{{ t('AppPage.PrimaryApkPath', '主 APK 路径') }}</span>
          <span class="app-info-value app-info-value--mono">{{ state.info.primaryApkPath || '-' }}</span>
        </div>
        <div class="app-info-row app-info-row--stacked">
          <span class="app-info-label">{{ t('AppPage.ApkPaths', 'APK 路径') }}</span>
          <div class="app-info-path-list">
            <div v-for="apkPath in state.info.apkPaths" :key="apkPath" class="app-info-value app-info-value--mono">{{ apkPath }}</div>
            <div v-if="state.info.apkPaths.length === 0" class="app-info-value">-</div>
          </div>
        </div>
      </div>
    </div>
  </DialogOverlay>
</template>

<script setup lang="ts">
import DialogOverlay from '../../../components/DialogOverlay.vue';
import { useI18n } from '../../../composables/useI18n';
import type { AppDetails } from '../../../types/apps';

defineProps<{
  state: {
    loading: boolean;
    appName: string;
    info: AppDetails | null;
  };
}>();
const emit = defineEmits<{ close: [] }>();
const { t } = useI18n();
</script>

<style scoped>
@keyframes spin {
  to { transform: rotate(360deg); }
}

.spinner {
  width: 24px;
  height: 24px;
  border: 3px solid var(--fluent-control-fill-secondary);
  border-top-color: var(--fluent-accent-default);
  border-radius: 50%;
  animation: spin 1s linear infinite;
  margin-bottom: 12px;
}

.dialog-backdrop {
  background: var(--fluent-overlay-inspector);
  backdrop-filter: blur(4px);
  padding: 24px;
  z-index: 1000;
}

.app-info-dialog {
  width: min(720px, calc(100vw - 48px));
  max-height: min(80vh, 720px);
  overflow: auto;
  background: var(--fluent-bg-layer);
  border: 1px solid var(--fluent-stroke-default);
  border-radius: 18px;
  box-shadow: 0 24px 72px rgba(15, 23, 42, 0.2);
  padding: 20px;
}

.app-info-dialog__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.app-info-dialog__title {
  font-size: 18px;
  font-weight: 700;
  color: var(--fluent-text-primary);
  word-break: break-all;
}

.app-info-dialog__subtitle {
  margin-top: 6px;
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.app-info-dialog__loading {
  min-height: 180px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--fluent-text-secondary);
}

.app-info-grid {
  display: grid;
  gap: 12px;
}

.app-info-row {
  display: grid;
  grid-template-columns: 140px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  padding: 12px 0;
  border-top: 1px solid var(--fluent-stroke-default);
}

.app-info-row--stacked {
  grid-template-columns: 1fr;
}

.app-info-label {
  font-size: 13px;
  color: var(--fluent-text-secondary);
}

.app-info-value {
  font-size: 13px;
  color: var(--fluent-text-primary);
  word-break: break-all;
}

.app-info-value--mono {
  font-family: "Consolas", "SFMono-Regular", monospace;
}

.app-info-path-list {
  display: grid;
  gap: 6px;
}
</style>
