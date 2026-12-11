<template>
  <SettingSection :title="t('Settings.About', '关于')">
    <SettingItem :title="t('Settings.AppVersion', '应用版本')" :description="appVersionDescription">
    </SettingItem>
    <SettingItem
      :title="t('Settings.CheckUpdates', '检查更新')"
      :description="t('Settings.CheckUpdatesDescription', '获取最新版本的应用程序')"
    >
      <button class="ui-control ui-button" :disabled="isCheckingUpdates" @click="checkForUpdates">
        {{ isCheckingUpdates ? t('Settings.CheckingUpdates', '检查中...') : t('Settings.CheckNow', '立即检查') }}
      </button>
    </SettingItem>
    <SettingItem title="GitHub" description="https://github.com/5656565566/AYLink.Extra">
      <button class="ui-control ui-button" @click="openGitHubRepository">{{ t('Settings.OpenGitHub', '打开 GitHub 仓库') }}</button>
    </SettingItem>
    <SettingItem
      :title="t('Settings.RestoreDefaults', '恢复默认设置')"
      :description="t('Settings.RestoreDefaultsDescription', '将所有设置恢复为初始状态')"
    >
      <button class="ui-control ui-button" @click="resetTheme">{{ t('Settings.Restore', '恢复') }}</button>
    </SettingItem>
  </SettingSection>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import SettingSection from '../../../components/SettingSection.vue';
import SettingItem from '../../../components/SettingItem.vue';
import { useI18n } from '../../../composables/useI18n';
import { useTheme } from '../../../services/theme';
import { useNotification } from '../../../services/notification';
import { apiFetch, readApiErrorMessage } from '../../../utils/api';

const { resetTheme } = useTheme();

const { t } = useI18n();

const notifications = useNotification();

const appVersionDescription = ref('1.0.0');

const currentAppVersion = ref('1.0.0');

const currentReleaseTag = ref('v1.0.0');

const latestReleaseUrl = ref('https://github.com/5656565566/AYLink.Extra/releases/latest');

const isCheckingUpdates = ref(false);

function normalizeVersion(value: string) {
  return value.trim().replace(/^[vV]/, '');
}

// 将 tag 版本拆成数字段 避免 1.10.0 被误判成小于 1.2.0
function compareVersions(left: string, right: string) {
  const leftCore = normalizeVersion(left).split('-', 1)[0];
  const rightCore = normalizeVersion(right).split('-', 1)[0];
  const leftParts = leftCore.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const rightParts = rightCore.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const length = Math.max(leftParts.length, rightParts.length);

  for (let index = 0; index < length; index += 1) {
    const leftValue = leftParts[index] ?? 0;
    const rightValue = rightParts[index] ?? 0;
    if (leftValue === rightValue) {
      continue;
    }

    return leftValue > rightValue ? 1 : -1;
  }

  return 0;
}

function openExternalUrl(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer');
}

function openGitHubRepository() {
  openExternalUrl('https://github.com/5656565566/AYLink.Extra');
}

async function loadAppVersion() {
  const response = await apiFetch('/api/app/version', {
    requiresAuth: false,
    retryOnUnauthorized: false,
    handleUnauthorized: false,
    handleForbidden: false
  });

  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, t('Settings.LoadVersionFailed', '加载版本信息失败')));
  }

  const payload = await response.json() as {
    version?: string;
    webVersion?: string;
    releaseTag?: string;
    latestReleaseUrl?: string;
  };

  const version = payload.webVersion ?? payload.version ?? '1.0.0';
  currentAppVersion.value = version;
  currentReleaseTag.value = payload.releaseTag ?? `v${version}`;
  latestReleaseUrl.value = payload.latestReleaseUrl ?? latestReleaseUrl.value;
  appVersionDescription.value = version;
}

async function checkForUpdates() {
  if (isCheckingUpdates.value) {
    return;
  }

  isCheckingUpdates.value = true;
  try {
    const response = await fetch('https://api.github.com/repos/5656565566/AYLink.Extra/releases/latest', {
      headers: {
        Accept: 'application/vnd.github+json'
      }
    });

    if (!response.ok) {
      throw new Error(t('Settings.CheckUpdatesFailedMessage', '获取最新版本失败'));
    }

    const payload = await response.json() as {
      html_url?: string;
      tag_name?: string;
    };

    const latestTag = payload.tag_name ?? '';
    const latestUrl = payload.html_url ?? latestReleaseUrl.value;
    const compareResult = compareVersions(currentReleaseTag.value, latestTag);

    if (compareResult < 0) {
      notifications.show({
        type: 'info',
        title: t('Settings.UpdateAvailableTitle', '发现新版本'),
        message: t('Settings.UpdateAvailableMessage', '当前版本 {0}，最新版本 {1}', currentAppVersion.value, normalizeVersion(latestTag))
      });
      openExternalUrl(latestUrl);
      return;
    }

    notifications.show({
      type: 'success',
      title: t('Settings.UpToDateTitle', '已是最新版本'),
      message: t('Settings.UpToDateMessage', '当前版本 {0} 已是最新版本', currentAppVersion.value)
    });
  } catch (error) {
    notifications.show({
      type: 'error',
      title: t('Settings.CheckUpdatesFailedTitle', '检查更新失败'),
      message: error instanceof Error ? error.message : t('Settings.CheckUpdatesFailedMessage', '获取最新版本失败')
    });
  } finally {
    isCheckingUpdates.value = false;
  }
}

onMounted(() => {
  void loadAppVersion().catch((error) => {
    console.error('Failed to load app version:', error);
    appVersionDescription.value = t('Settings.VersionUnavailable', '版本信息不可用');
  });
});
</script>
