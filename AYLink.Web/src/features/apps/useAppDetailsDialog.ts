import { onUnmounted, ref } from 'vue';
import { useI18n } from '../../composables/useI18n';
import { useNotification } from '../../services/notification';
import { apiFetch, readApiErrorMessage } from '../../utils/api';
import { isAbortError } from '../../lib/async/abort';
import { createLatestRequestController } from '../../lib/async/latestRequest';
import { normalizeDeviceId, normalizePackageName } from '../../lib/input/normalize';
import type { AppDetails, AppInfo } from '../../types/apps';

export function useAppDetailsDialog() {
  const { t } = useI18n();
  const notifications = useNotification();
  const request = createLatestRequestController();
  const state = ref({
    show: false,
    loading: false,
    appName: '',
    info: null as AppDetails | null
  });

  async function open(deviceId: string, app: AppInfo) {
    const targetDeviceId = normalizeDeviceId(deviceId);
    const packageName = normalizePackageName(app.PackageName);
    if (!targetDeviceId) throw new Error(t('Common.InvalidDevice', '无效的设备标识'));
    if (!packageName) throw new Error(t('AppPage.InvalidPackageName', '无效的应用包名'));

    const { requestId, signal } = request.begin();
    const isCurrent = () => !signal.aborted && request.isLatest(requestId);
    state.value = { show: true, loading: true, appName: app.Name, info: null };
    try {
      const response = await apiFetch(`/api/devices/${targetDeviceId}/apps/info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageName }),
        signal
      });
      if (!isCurrent()) return;
      if (!response.ok) {
        throw new Error(await readApiErrorMessage(response, t('AppPage.InfoLoadFailed', '应用信息加载失败')));
      }
      const info = await response.json() as AppDetails;
      if (!isCurrent()) return;
      state.value = { show: true, loading: false, appName: app.Name, info };
    } catch (error) {
      if (!isCurrent() || isAbortError(error)) return;
      console.error('Failed to load app info', error);
      notifications.show({
        type: 'error',
        title: t('Common.OperationFailed', '操作失败'),
        message: error instanceof Error ? error.message : t('AppPage.InfoLoadFailed', '应用信息加载失败')
      });
    } finally {
      if (isCurrent()) state.value.loading = false;
      request.finalize(requestId);
    }
  }

  function close() {
    request.cancel();
    state.value.show = false;
  }

  onUnmounted(() => request.dispose());
  return { state, open, close };
}
