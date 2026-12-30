import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import App from './App.vue';
import { resetDialogServiceForTests, useDialog } from './services/dialog';
import HomeView from './views/HomeView.vue';

vi.mock('./services/auth', () => ({
  useAuth: () => ({ isAuthenticated: { value: true } }),
  hasPermission: (key: string) => key === 'devices.view'
}));
vi.mock('./services/background', () => ({ backgroundEnabled: false, currentBackgroundImage: null }));
vi.mock('./utils/api', () => ({
  apiFetch: async (url: string) => Response.json(url === '/api/devices' ? [] : { items: [] })
}));

enableAutoUnmount(afterEach);
afterEach(() => {
  vi.unstubAllGlobals();
  resetDialogServiceForTests();
});

async function setup(width: number) {
  vi.stubGlobal('innerWidth', width);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: HomeView },
      { path: '/tasks', name: 'tasks', component: { template: '<div />' } },
      { path: '/settings', name: 'settings', component: { template: '<div />' } }
    ]
  });
  await router.push('/');
  const view = mount(App, { attachTo: document.body, global: { plugins: [router] } });
  await flushPromises();
  return view;
}

describe('responsive navigation', () => {
  it('opens from the phone toolbar, respects permissions and remains reachable after navigation', async () => {
    const view = await setup(390);
    expect(view.find('.sidebar').exists()).toBe(false);
    await view.get('.title-bar .mobile-navigation').trigger('click');
    expect(view.findAll('.drawer .nav-label').map(link => link.text())).toEqual(['首页', '任务管理', '设置']);
    expect(view.get('main').attributes('inert')).toBeDefined();
    await view.get('.drawer').trigger('keydown', { key: 'Escape' });
    expect(view.find('.drawer').exists()).toBe(false);
    await view.get('.mobile-navigation').trigger('click');
    await view.get('.drawer a[href="/settings"]').trigger('click');
    await flushPromises();
    expect(view.find('.drawer').exists()).toBe(false);
    expect(view.find('.title-bar').exists()).toBe(false);
    await view.get('.mobile-navigation').trigger('click');
    await view.get('.drawer-backdrop').trigger('click');
    expect(view.find('.drawer').exists()).toBe(false);
  });

  it('keeps the tablet rail compact while preserving the desktop sidebar preference', async () => {
    const view = await setup(960);
    expect(view.get('.sidebar').classes()).not.toContain('collapsed');
    vi.stubGlobal('innerWidth', 640);
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(view.get('.sidebar').classes()).toContain('collapsed');
    await view.get('.hamburger-btn').trigger('click');
    expect(view.find('.drawer').exists()).toBe(true);
    vi.stubGlobal('innerWidth', 960);
    window.dispatchEvent(new Event('resize'));
    await flushPromises();
    expect(view.find('.drawer').exists()).toBe(false);
    expect(view.get('.sidebar').classes()).not.toContain('collapsed');
    await view.get('.hamburger-btn').trigger('click');
    expect(view.get('.sidebar').classes()).toContain('collapsed');
  });

  it('focuses cancel for a compact device confirmation and never confirms via Enter on cancel', async () => {
    const view = await setup(390);
    const result = useDialog().confirm('移除设备', '确定要移除此设备吗？');
    await flushPromises();
    const cancel = view.get('.app-dialog__footer .transparent');
    expect(document.activeElement).toBe(cancel.element);

    await cancel.trigger('keydown', { key: 'Enter' });
    await cancel.trigger('click');
    expect(await result).toBe(false);
  });
});
