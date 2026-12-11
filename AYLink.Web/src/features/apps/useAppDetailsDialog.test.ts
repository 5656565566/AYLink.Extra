import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppDetailsDialog } from './useAppDetailsDialog';
import { apiFetch } from '../../utils/api';

vi.mock('../../composables/useI18n', () => ({ useI18n: () => ({ t: (_key: string, fallback: string) => fallback }) }));
vi.mock('../../services/notification', () => ({ useNotification: () => ({ show: vi.fn() }) }));
vi.mock('../../utils/api', () => ({ apiFetch: vi.fn(), readApiErrorMessage: vi.fn() }));

function createDialog() {
  let dialog!: ReturnType<typeof useAppDetailsDialog>;
  const wrapper = mount(defineComponent({ setup() { dialog = useAppDetailsDialog(); return () => null; } }));
  return { dialog, wrapper };
}

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((done) => { resolve = done; });
  return { promise, resolve };
}

describe('application details request ownership', () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it('does not reopen a closed dialog when an ignored abort resolves', async () => {
    const response = deferredResponse();
    vi.mocked(apiFetch).mockReturnValueOnce(response.promise);
    const { dialog, wrapper } = createDialog();
    const pending = dialog.open('1', { Name: 'App', PackageName: 'com.example.app' });
    const signal = vi.mocked(apiFetch).mock.calls[0]![1]!.signal as AbortSignal;
    dialog.close();
    expect(signal.aborted).toBe(true);
    response.resolve(new Response(JSON.stringify({ packageName: 'com.example.app' })));
    await pending;
    expect(dialog.state.value.show).toBe(false);
    expect(dialog.state.value.info).toBeNull();
    wrapper.unmount();
  });

  it('keeps the latest application when responses arrive in reverse order', async () => {
    const first = deferredResponse(), second = deferredResponse();
    vi.mocked(apiFetch).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { dialog, wrapper } = createDialog();
    const older = dialog.open('1', { Name: 'First', PackageName: 'com.example.first' });
    const newer = dialog.open('1', { Name: 'Second', PackageName: 'com.example.second' });
    second.resolve(new Response(JSON.stringify({ packageName: 'com.example.second' })));
    await newer;
    first.resolve(new Response(JSON.stringify({ packageName: 'com.example.first' })));
    await older;
    expect(dialog.state.value.appName).toBe('Second');
    expect(dialog.state.value.info?.packageName).toBe('com.example.second');
    wrapper.unmount();
  });

  it('aborts pending details on unmount', async () => {
    const response = deferredResponse();
    vi.mocked(apiFetch).mockReturnValueOnce(response.promise);
    const { dialog, wrapper } = createDialog();
    const pending = dialog.open('1', { Name: 'App', PackageName: 'com.example.app' });
    const signal = vi.mocked(apiFetch).mock.calls[0]![1]!.signal as AbortSignal;
    wrapper.unmount();
    expect(signal.aborted).toBe(true);
    response.resolve(new Response('{}'));
    await pending;
    expect(dialog.state.value.info).toBeNull();
  });
});
