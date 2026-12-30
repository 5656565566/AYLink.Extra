import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storageKeys } from '../core/storage/keys';
import { resetDialogServiceForTests, useDialog } from '../services/dialog';
import { requestWorkspaceOpen } from '../services/workspaceNavigation';
import type { DeviceGroupSummary, DeviceSummary } from '../types/devices';
import { apiFetch } from '../utils/api';
import HomeView from './HomeView.vue';

const { permissions, push } = vi.hoisted(() => ({
  permissions: new Set<string>(),
  push: vi.fn()
}));

vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }));
vi.mock('../services/auth', () => ({ hasPermission: (key: string) => permissions.has(key) }));
vi.mock('../services/workspaceNavigation', () => ({ requestWorkspaceOpen: vi.fn() }));
vi.mock('../utils/api', () => ({ apiFetch: vi.fn() }));

const office = { Id: 11, Name: 'A' };
const lab = { Id: 22, Name: 'B' };
const internal = { Id: 33, Name: '内部组', IsInternal: true };
let groups: DeviceGroupSummary[];
let devices: DeviceSummary[];

enableAutoUnmount(afterEach);

beforeEach(() => {
  vi.clearAllMocks();
  permissions.clear();
  permissions.add('devices.view');
  localStorage.removeItem(storageKeys.app.homeDeviceViewMode);
  groups = [office, lab, { Id: 44, Name: 'C' }, { Id: 55, Name: 'D' }];
  devices = [
    { Id: 1, Name: 'Pixel', Status: 'online', Groups: [office, lab] },
    { Id: 2, Name: 'Tablet', Status: 'offline', Groups: [office] },
    { Id: 3, Name: 'Phone', Status: 'offline', Groups: null }
  ];
  vi.mocked(apiFetch).mockImplementation(async (url, options) => {
    if (options?.method === 'DELETE') {
      devices = devices.filter(device => url !== `/api/devices/${device.Id}`);
      return new Response(null, { status: 204 });
    }
    if (url === '/api/devices') return Response.json(devices);
    if (url === '/api/device-groups/options') return Response.json({ items: groups });
    if (url === '/api/device-groups') return Response.json({ items: [internal, ...groups] });
    if (url === '/api/devices/2') return Response.json({ Id: 2, Name: 'Tablet', Status: 'offline' });
    if (url.includes('/preview?')) return new Response(new Blob(['preview'], { type: 'image/jpeg' }));
    throw new Error(`Unexpected URL: ${url}`);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetDialogServiceForTests();
  localStorage.removeItem(storageKeys.app.homeDeviceViewMode);
});

async function setup(preview = false) {
  if (preview) localStorage.setItem(storageKeys.app.homeDeviceViewMode, 'preview');
  const wrapper = mount(HomeView, { attachTo: document.body });
  await flushPromises();
  return wrapper;
}

describe('HomeView group filter', () => {
  it('keeps all devices in the picker only and filters by visible memberships without selecting the row', async () => {
    permissions.add('accounts.manage');
    devices[2] = { Id: 3, Name: 'Phone', Status: 'offline', Groups: [internal] };
    const view = await setup();
    expect(apiFetch).toHaveBeenCalledWith('/api/device-groups', expect.anything());
    expect(view.get('.group-select button').text()).toBe('全部分组');
    expect(view.text()).not.toContain('全部设备');
    expect(view.findAll('.group-shortcut').map(button => button.text())).toEqual(['A2', 'B1', 'C0']);

    await view.get('.group-link').trigger('click');
    expect(view.findAll('.list-row')).toHaveLength(2);
    expect(view.find('.list-row--selected').exists()).toBe(false);
    await view.get('.list-row').trigger('click');
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    expect(view.findAll('[role="option"]').map(item => item.text())).toEqual(['全部设备3', 'A2', 'B1', 'C0', 'D0', '未分组1']);
    await view.get('[role="option"]').trigger('click');
    expect(view.findAll('.list-row')).toHaveLength(3);
    expect(view.find('.list-row--selected').exists()).toBe(false);
    expect(view.text()).not.toContain('全部设备');
    expect(view.text()).not.toContain('内部组');
  });

  it('only links authorized groups and keeps devices in other groups out of the ungrouped filter', async () => {
    groups = [office];
    devices.push({ Id: 4, Name: 'Laptop', Status: 'offline', Groups: [lab] });
    const view = await setup();
    expect(view.findAll('.group-link').map(link => link.text())).toEqual(['A', 'A', '未分组']);

    await view.get('.actions .dropdown-container > button').trigger('click');
    await view.get('.actions .dropdown-item:nth-child(2)').trigger('click');
    await flushPromises();
    expect(view.get('.preview-name-bar').attributes('title')).toBe('Pixel · A');
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    expect(view.findAll('[role="option"]').map(item => item.text())).toEqual(['全部设备4', 'A2', '未分组1']);
    await view.get('[role="option"]:last-child').trigger('click');
    expect(view.findAll('.preview-card')).toHaveLength(1);
    expect(view.get('.preview-name-bar').text()).toBe('Phone');
  });

  it('supports search, empty groups, keyboard selection and removing a shortcut on refresh', async () => {
    const view = await setup();
    expect(apiFetch).toHaveBeenCalledWith('/api/device-groups/options', expect.anything());
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    const input = view.get('.group-menu input');
    await input.setValue('nothing');
    expect(view.text()).toContain('没有匹配的分组');
    await input.setValue('d');
    await input.trigger('keydown', { key: 'Enter' });
    expect(view.get('.group-shortcut').text()).toBe('D0');
    expect(view.get('.empty-state').text()).toContain('该分组暂无设备');

    groups = [office, lab];
    await view.get('.empty-state button').trigger('click');
    await flushPromises();
    expect(view.findAll('.list-row')).toHaveLength(3);
    expect(view.get('.group-select').text()).not.toContain('D');
    await view.get('.group-menu input').trigger('keydown', { key: 'ArrowUp' });
    await view.get('.group-menu input').trigger('keydown', { key: 'Enter' });
    expect(view.get('.list-body').text()).toContain('Phone');
    expect(view.findAll('.list-row')).toHaveLength(1);
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    await view.get('.group-menu input').trigger('keydown', { key: 'Escape' });
    expect(view.find('.group-menu').exists()).toBe(false);
    expect(view.findAll('.list-row')).toHaveLength(1);
  });

  it('preserves membership when a single-device status response omits groups', async () => {
    permissions.add('devices.control');
    const view = await setup();
    await view.get('.group-shortcut').trigger('click');
    await view.get('.list-row:nth-child(2) [title="启动投屏"]').trigger('click');
    await flushPromises();
    expect(view.findAll('.list-row')).toHaveLength(2);
    expect(requestWorkspaceOpen).not.toHaveBeenCalled();
  });
});

describe('HomeView device wall', () => {
  it('shares the group filter, opens the online screen directly and keeps offline management in the name bar', async () => {
    permissions.add('devices.control');
    permissions.add('devices.manage');
    const view = await setup();
    await view.get('.group-shortcut').trigger('click');
    await view.get('.actions .dropdown-container > button').trigger('click');
    await view.get('.actions .dropdown-item:nth-child(2)').trigger('click');
    await flushPromises();

    expect(view.findAll('.preview-card')).toHaveLength(2);
    const online = view.get('.preview-card:first-child');
    const offline = view.get('.preview-card:last-child');
    expect(online.find('.preview-image').exists()).toBe(true);
    await online.get('.preview-screen-button').trigger('click');
    await flushPromises();
    expect(requestWorkspaceOpen).toHaveBeenCalledWith('screencast', { deviceId: '1', deviceName: 'Pixel' });
    expect(offline.get('.preview-screen-button').attributes('disabled')).toBeDefined();
    expect(offline.find('.preview-offline').exists()).toBe(true);
    await offline.get('.preview-name-bar').trigger('click');
    const menu = document.querySelector('.device-menu');
    expect(menu?.textContent).toContain('设备设置');
    expect(menu?.textContent).not.toContain('投屏');
    expect(menu?.textContent).not.toContain('新建显示');
  });

  it('rotates raw landscape previews and keeps casting available when the image cannot be decoded', async () => {
    permissions.add('devices.control');
    const view = await setup(true);
    const image = view.get('.preview-image');
    Object.defineProperties(image.element, {
      naturalWidth: { value: 426 },
      naturalHeight: { value: 240 }
    });
    await image.trigger('load');
    expect(image.classes()).toContain('landscape');
    await image.trigger('error');
    expect(view.find('.preview-image').exists()).toBe(false);
    expect(view.find('.preview-unavailable').exists()).toBe(true);
    expect(view.get('.preview-screen-button').attributes('title')).toContain('暂无截图');

    await view.get('.preview-name-bar').trigger('click');
    document.querySelector<HTMLButtonElement>('.device-menu button')?.click();
    await flushPromises();
    expect(requestWorkspaceOpen).toHaveBeenCalledWith('screencast', { deviceId: '1', deviceName: 'Pixel' });
    expect(document.querySelector('.device-menu')).toBeNull();
  });

  it('makes the name bar usable with file access alone and hides unavailable operations', async () => {
    permissions.add('files.access');
    const view = await setup(true);
    expect(view.get('.preview-screen-button').attributes('disabled')).toBeDefined();
    await view.get('.preview-name-bar').trigger('click');
    const actions = document.querySelectorAll<HTMLButtonElement>('.device-menu button');
    expect(Array.from(actions, button => button.textContent?.trim())).toEqual(['文件管理']);
    actions[0]?.click();
    await flushPromises();
    expect(push).toHaveBeenCalledWith({ name: 'files' });
    expect(document.querySelector('.device-menu')).toBeNull();
    expect(view.get('.preview-card:nth-child(2) .preview-name-bar').attributes('disabled')).toBeDefined();
  });
});

describe('HomeView compact layouts', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 390);
  });

  it('shows only the current group on phones and shares it with the wall and tablet shortcut', async () => {
    const view = await setup();
    expect(view.find('.group-shortcut').exists()).toBe(false);
    expect(view.get('.group-trigger').text()).toBe('全部分组');
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    await view.get('.group-menu input').setValue('b');
    await view.get('.group-menu input').trigger('keydown', { key: 'Enter' });
    expect(view.get('.group-trigger').text()).toBe('B');
    expect(view.get('.group-link').text()).toBe('B');
    expect(view.get('.extra-groups').text()).toBe('+1');

    await view.get('.change-view').trigger('click');
    await flushPromises();
    expect(view.findAll('.preview-card')).toHaveLength(1);
    expect(view.get('.group-trigger').text()).toBe('B');
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    expect(view.find('[aria-selected="true"] .selected-mark').exists()).toBe(true);
    await view.get('.group-menu input').trigger('keydown', { key: 'Escape' });

    vi.stubGlobal('innerWidth', 768);
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(view.get('.group-trigger').text()).toBe('全部分组');
    expect(view.findAll('.group-shortcut').map(button => button.text())).toEqual(['B1']);
    expect(view.findAll('.preview-card')).toHaveLength(1);
  });

  it('casts from an online row and shows only management actions for an offline device', async () => {
    permissions.add('devices.control');
    permissions.add('devices.manage');
    const view = await setup();
    expect(view.find('.list-header').exists()).toBe(false);
    await view.get('.row-target').trigger('click');
    await flushPromises();
    expect(requestWorkspaceOpen).toHaveBeenCalledWith('screencast', { deviceId: '1', deviceName: 'Pixel' });

    const row = view.get('.list-row:nth-child(2)');
    await row.get('.row-target').trigger('click');
    await flushPromises();
    expect(document.querySelector('.sheet-head')?.textContent).toContain('离线');
    expect(document.querySelector('.sheet-actions')?.textContent).toContain('设备设置');
    expect(document.querySelector('.sheet-actions')?.textContent).not.toContain('投屏');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await flushPromises();
    expect(document.querySelector('.device-menu')).toBeNull();
    expect(document.activeElement).toBe(row.get('.row-target').element);
    expect(requestWorkspaceOpen).toHaveBeenCalledTimes(1);
  });

  it('exposes only authorized memberships and file access without allowing management or casting', async () => {
    permissions.add('files.access');
    groups = [office, lab];
    devices[0]?.Groups?.push({ Id: 99, Name: '隐藏组' });
    const view = await setup();
    expect(view.find('.add-device').exists()).toBe(false);
    await view.get('.more-actions').trigger('click');
    expect(view.find('.begin-selection').exists()).toBe(false);
    await view.get('.more-actions').trigger('click');
    await view.get('.extra-groups').trigger('click');
    await flushPromises();
    expect(document.querySelector('.sheet-groups')?.textContent).toBe('AB');
    expect(document.querySelector('.sheet-actions')?.textContent?.trim()).toBe('文件管理');
    document.querySelector<HTMLButtonElement>('.sheet-groups button:last-child')?.click();
    await flushPromises();
    expect(view.get('.group-trigger').text()).toBe('B');
    expect(document.querySelector('.device-menu')).toBeNull();
    await view.get('.row-target').trigger('click');
    document.querySelector<HTMLButtonElement>('.sheet-actions button')?.click();
    await flushPromises();
    expect(requestWorkspaceOpen).toHaveBeenCalledWith('files', { deviceId: '1', deviceName: 'Pixel' });
    expect(requestWorkspaceOpen).toHaveBeenCalledTimes(1);
  });

  it('selects only visible devices from the wall, respects cancellation and exits on confirmed deletion', async () => {
    permissions.add('devices.manage');
    const view = await setup(true);
    await view.get('.group-trigger').trigger('click');
    await flushPromises();
    await view.get('.group-option:nth-child(2)').trigger('click');
    await view.get('.more-actions').trigger('click');
    await view.get('.begin-selection').trigger('click');
    expect(view.findAll('.row-target')).toHaveLength(2);
    expect(view.find('.device-menu-trigger').exists()).toBe(false);
    await view.get('.row-target').trigger('click');
    expect(view.get('.selection-bar').text()).toContain('已选 1 台');
    await view.get('.select-all').trigger('click');
    expect(view.findAll('.list-row--selected')).toHaveLength(2);
    await view.get('.select-all').trigger('click');
    expect(view.get('.remove-selected').attributes('disabled')).toBeDefined();
    await view.get('.select-all').trigger('click');

    const dialog = useDialog();
    await view.get('.remove-selected').trigger('click');
    expect(dialog.currentDialog.value?.kind).toBe('confirm');
    dialog.resolveDialog(false);
    await flushPromises();
    expect(devices).toHaveLength(3);
    expect(view.findAll('.list-row--selected')).toHaveLength(2);
    await view.get('.remove-selected').trigger('click');
    dialog.resolveDialog(true);
    await flushPromises();
    expect(devices.map(device => device.Id)).toEqual([3]);
    expect(view.find('.selection-bar').exists()).toBe(false);
    expect(view.get('.group-trigger').text()).toBe('A');
  });

  it('moves focus into add and rename dialogs so Escape closes them without activating a row', async () => {
    permissions.add('devices.manage');
    const view = await setup();
    await view.get('.add-device').trigger('click');
    await flushPromises();
    const address = view.get('.add-device-dialog [autofocus]');
    expect(document.activeElement).toBe(address.element);
    await address.trigger('keydown', { key: 'Escape' });
    expect(view.find('.add-device-dialog').exists()).toBe(false);

    await view.get('.device-menu-trigger').trigger('click');
    document.querySelector<HTMLButtonElement>('.sheet-actions button:nth-last-child(2)')?.click();
    await flushPromises();
    const name = view.get('.dialog input');
    expect(document.activeElement).toBe(name.element);
    await name.trigger('keydown', { key: 'Escape' });
    expect(view.find('.dialog').exists()).toBe(false);
    expect(requestWorkspaceOpen).not.toHaveBeenCalled();
  });

  it('keeps preview refresh stopped when the wall request finishes after entering selection', async () => {
    permissions.add('devices.manage');
    const view = await setup();
    const start = vi.spyOn(window, 'setInterval');
    const stop = vi.spyOn(window, 'clearInterval');
    let complete: ((response: Response) => void) | undefined;
    vi.mocked(apiFetch).mockImplementationOnce(() => new Promise(resolve => {
      complete = resolve;
    }));

    await view.get('.change-view').trigger('click');
    expect(start).toHaveBeenCalledTimes(1);
    await view.get('.more-actions').trigger('click');
    await view.get('.begin-selection').trigger('click');
    expect(stop).toHaveBeenCalledWith(start.mock.results[0]?.value);

    if (!complete) throw new Error('Expected a pending device list request');
    complete(Response.json(devices));
    await flushPromises();
    expect(view.find('.selection-bar').exists()).toBe(true);
    expect(start).toHaveBeenCalledTimes(1);
  });
});
