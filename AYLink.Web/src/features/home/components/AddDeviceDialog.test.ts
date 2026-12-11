import { mount, flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AddDeviceDialog from './AddDeviceDialog.vue';
import { apiFetch } from '../../../utils/api';

vi.mock('../../../composables/useI18n', () => ({ useI18n: () => ({ t: (_key: string, fallback: string) => fallback }) }));
vi.mock('../../../utils/api', () => ({ apiFetch: vi.fn(), readApiErrorMessage: vi.fn(async () => 'Failed') }));

describe('AddDeviceDialog', () => {
  beforeEach(() => vi.mocked(apiFetch).mockReset());

  it('validates the address and sends Wi-Fi pairing fields before refreshing its owner', async () => {
    const wrapper = mount(AddDeviceDialog, { props: { devices: [] } });
    await wrapper.get('button.primary').trigger('click');
    expect(wrapper.text()).toContain('请输入 IP 地址');
    expect(apiFetch).not.toHaveBeenCalled();
    const inputs = wrapper.findAll('input');
    await inputs[0]!.setValue(' Device ');
    await inputs[1]!.setValue(' 192.168.1.2 ');
    await inputs[3]!.setValue('37000');
    await inputs[4]!.setValue(' 123456 ');
    vi.mocked(apiFetch).mockResolvedValueOnce(new Response('{}'));
    await wrapper.get('button.primary').trigger('click');
    await flushPromises();
    expect(JSON.parse(String(vi.mocked(apiFetch).mock.calls[0]![1]!.body))).toEqual({
      Serial: '192.168.1.2:5555', Name: 'Device', PairingPort: 37000, PairingCode: '123456'
    });
    expect(wrapper.emitted('close')).toHaveLength(1);
    expect(wrapper.emitted('added')).toHaveLength(1);
    wrapper.unmount();
  });

  it('cancels USB discovery when the dialog unmounts', async () => {
    let resolve!: (value: Response) => void;
    vi.mocked(apiFetch).mockReturnValueOnce(new Promise<Response>((done) => { resolve = done; }));
    const wrapper = mount(AddDeviceDialog, { props: { devices: [] } });
    await wrapper.findAll('[role="tab"]')[1]!.trigger('click');
    const signal = vi.mocked(apiFetch).mock.calls[0]![1]!.signal as AbortSignal;
    wrapper.unmount();
    expect(signal.aborted).toBe(true);
    resolve(new Response('{"devices":[]}'));
    await flushPromises();
  });
});
