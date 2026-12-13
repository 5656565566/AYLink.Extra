import { ref } from 'vue';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SettingsView from './SettingsView.vue';
import { useAppSettings } from '../services/appSettings';
import DeviceGroupSettings from '../features/settings/components/DeviceGroupSettings.vue';
import LocalWebRtcSettings from '../features/settings/components/LocalWebRtcSettings.vue';
import InputMappingSettings from '../features/settings/components/InputMappingSettings.vue';
import { apiFetch } from '../utils/api';
import { loadLocalWebRtcFileTransferPreferred, loadLocalWebRtcOverrideEnabled, setLocalWebRtcFileTransferPreferred } from '../services/webrtcSettings';
import { storageKeys } from '../core/storage/keys';

enableAutoUnmount(afterEach);

const currentUser = ref({ Id: 1, Username: 'test' });
const { permissions } = vi.hoisted(() => ({ permissions: new Set<string>() }));
vi.mock('../services/auth', () => ({
  useAuth: () => ({ currentUser }),
  hasPermission: (permission: string) => permissions.has(permission),
  logout: vi.fn(),
  logoutAll: vi.fn(),
}));
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('../composables/useI18n', () => ({
  useI18n: () => ({ t: (_key: string, fallback = '') => fallback, currentLocale: 'zh-CN', languages: [], setLocale: vi.fn() }),
}));
vi.mock('../utils/api', () => ({
  apiFetch: vi.fn(async () => new Response('{"version":"1.0.0"}')),
  readApiErrorMessage: vi.fn(),
  resolveApiErrorMessage: vi.fn(),
}));

beforeEach(() => {
  localStorage.clear();
  permissions.clear();
  vi.mocked(apiFetch).mockClear();
  vi.mocked(apiFetch).mockImplementation(async (url) => {
    if (url === '/api/device-groups') return new Response(JSON.stringify({ items: [{ Id: 1, Name: 'Group', Description: '', DeviceCount: 0, UserCount: 0, RoleCount: 0 }] }));
    if (url === '/api/accounts/users') return new Response(JSON.stringify({ users: [{ Id: 2, Username: 'user' }], roles: [{ Id: 3, Name: 'role' }] }));
    if (url === '/api/devices') return new Response(JSON.stringify([{ Id: 4, Name: 'Device' }]));
    return new Response('{"version":"1.0.0"}');
  });
  currentUser.value = { Id: 1, Username: 'test' };
});

describe('group management permissions', () => {
  it('does not show or load group management for a device-only administrator', async () => {
    permissions.add('devices.manage');
    permissions.add('devices.view');
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(wrapper.text()).not.toContain('分组管理');
    expect(vi.mocked(apiFetch).mock.calls.map(([url]) => url)).not.toContain('/api/device-groups');
  });

  it.each([
    ['accounts.manage'],
    ['accounts.manage', 'devices.manage'],
    ['accounts.manage', 'devices.view'],
    ['accounts.manage', 'devices.manage', 'devices.view'],
  ].map((granted) => ({ granted })))('loads only permitted data for $granted', async ({ granted }) => {
    granted.forEach((permission) => permissions.add(permission));
    const wrapper = mount(SettingsView);
    await flushPromises();
    const vm = wrapper.getComponent(DeviceGroupSettings).vm as unknown as {
      groupManagementError: string;
      groupManagementDevices: unknown[];
      groupManagementUsers: unknown[];
      groupManagementRoles: unknown[];
      refreshGroupManagementList: () => Promise<void>;
    };
    const requests = vi.mocked(apiFetch).mock.calls.map(([url]) => url);
    expect(requests).toContain('/api/device-groups');
    expect(requests).toContain('/api/accounts/users');
    const includeDevices = permissions.has('devices.manage') && permissions.has('devices.view');
    expect(requests.includes('/api/devices')).toBe(includeDevices);
    expect(vm.groupManagementDevices).toHaveLength(includeDevices ? 1 : 0);
    expect(vm.groupManagementUsers).toHaveLength(1);
    expect(vm.groupManagementRoles).toHaveLength(1);
    expect(vm.groupManagementError).toBe('');
    vi.mocked(apiFetch).mockClear();
    await vm.refreshGroupManagementList();
    expect(vi.mocked(apiFetch).mock.calls.map(([url]) => url)).toEqual(['/api/device-groups']);
    expect(vm.groupManagementUsers).toHaveLength(1);
    expect(vm.groupManagementRoles).toHaveLength(1);
  });
});

describe('local WebRTC file transfer preference', () => {
  const selector = 'input[aria-label="文件上传下载优先使用 WebRTC"]';

  it('is enabled by default independently of the ICE override and saves changes immediately', async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(wrapper.get<HTMLInputElement>(selector).element.checked).toBe(true);
    expect(loadLocalWebRtcOverrideEnabled('1')).toBe(false);
    await wrapper.get(selector).setValue(false);
    expect(loadLocalWebRtcFileTransferPreferred('1')).toBe(false);
    expect(loadLocalWebRtcFileTransferPreferred('2')).toBe(true);
    wrapper.unmount();
    const reopened = mount(SettingsView);
    await flushPromises();
    expect(reopened.get<HTMLInputElement>(selector).element.checked).toBe(false);
  });

  it('restores the current account preference without changing another account', async () => {
    setLocalWebRtcFileTransferPreferred(false, '1');
    setLocalWebRtcFileTransferPreferred(false, '2');
    const wrapper = mount(SettingsView);
    await flushPromises();
    const section = wrapper.getComponent(LocalWebRtcSettings);
    await section.findAll('input[type="checkbox"]')[1]!.setValue(true);
    const reset = section.findAll('button').find((button) => button.text() === '恢复默认设置');
    expect(reset).toBeDefined();
    await reset!.trigger('click');
    expect(loadLocalWebRtcFileTransferPreferred('1')).toBe(true);
    expect(loadLocalWebRtcFileTransferPreferred('2')).toBe(false);
  });
});

describe('settings component ownership', () => {
  it('saves the background cast connection limit in the extracted general section', async () => {
    const settings = useAppSettings();
    settings.setActiveCastSessionCount(1);
    const wrapper = mount(SettingsView);
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>('input[aria-label="活跃会话数"]');
    await input.setValue('0');
    await input.trigger('change');
    expect(settings.activeCastSessionCount.value).toBe(0);
    wrapper.unmount();
    const reopened = mount(SettingsView);
    expect(reopened.get<HTMLInputElement>('input[aria-label="活跃会话数"]').element.value).toBe('0');
    settings.setActiveCastSessionCount(1);
  });

  it('keeps the section order and remote settings permission checks', async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(wrapper.findAll('.section-title').map((title) => title.text())).toEqual([
      '通用', '操作', '外观', '按键映射', '关于', '本地 WebRTC 网络偏好', '账户'
    ]);
    expect(vi.mocked(apiFetch).mock.calls.map(([url]) => url)).not.toContain('/api/settings/webrtc-network');
  });

  it('loads remote settings for a viewer without saving the response', async () => {
    permissions.add('settings.view');
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(wrapper.text()).toContain('WebRTC 网络');
    const calls = vi.mocked(apiFetch).mock.calls.filter(([url]) => url === '/api/settings/webrtc-network');
    expect(calls).toHaveLength(1);
    expect(calls[0]![1]?.method).toBeUndefined();
  });

  it('captures input mapping keys and removes the listener when its component unmounts', async () => {
    const wrapper = mount(InputMappingSettings);
    await wrapper.findAll('.key-capture-btn')[0]!.trigger('click');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyQ', key: 'q', cancelable: true }));
    expect(localStorage.getItem(storageKeys.inputMapping.mouseCaptureKey)).toBe('KeyQ');

    await wrapper.findAll('.key-capture-btn')[0]!.trigger('click');
    wrapper.unmount();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', cancelable: true }));
    expect(localStorage.getItem(storageKeys.inputMapping.mouseCaptureKey)).toBe('KeyQ');
  });
});
