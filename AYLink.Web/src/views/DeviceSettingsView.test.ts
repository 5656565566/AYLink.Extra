import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DeviceSettingsView from './DeviceSettingsView.vue';

const {
  apiFetchMock,
  routeParams
} = vi.hoisted(() => ({
  apiFetchMock: vi.fn(),
  routeParams: { id: '1' } as Record<string, string>
}));

vi.mock('vue-router', () => ({
  useRoute: () => ({
    fullPath: '/device-settings/1',
    params: routeParams
  }),
  useRouter: () => ({
    back: vi.fn(),
    push: vi.fn()
  })
}));

vi.mock('../composables/useI18n', () => ({
  useI18n: () => ({
    t: (_key: string, fallback = '') => fallback
  })
}));

vi.mock('../utils/api', () => ({
  apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  readApiErrorMessage: vi.fn(async (_response: Response, fallback: string) => fallback),
  resolveApiErrorMessage: (error: Error) => error.message
}));

const jsonResponse = (payload: unknown) =>
  new Response(JSON.stringify(payload), {
    headers: {
      'Content-Type': 'application/json'
    }
  });

describe('DeviceSettingsView', () => {
  beforeEach(() => {
    apiFetchMock.mockReset();
    routeParams.id = '1';
  });

  it('preserves an explicitly selected video encoder when saving settings', async () => {
    let savedBody: Record<string, unknown> = {};
    apiFetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/devices') {
        return jsonResponse([{ Id: 1, Name: 'Pixel' }]);
      }
      if (url === '/api/devices/1/settings' && options?.method === 'PUT') {
        savedBody = JSON.parse(String(options.body));
        return jsonResponse(savedBody);
      }
      if (url === '/api/devices/1/settings') {
        return jsonResponse({
          VideoCodec: 'h265',
          VideoEncoder: 'OMX.qcom.video.encoder.avc'
        });
      }
      return new Response(null, { status: 404 });
    });

    const wrapper = mount(DeviceSettingsView);
    await flushPromises();

    expect(wrapper.get<HTMLSelectElement>('[data-field="VideoEncoder"] select').element.value).toBe('OMX.qcom.video.encoder.avc');
    await wrapper.get('[data-field="VideoBitRate"] select').setValue('8');
    await flushPromises();

    expect(savedBody.VideoBitRate).toBe(8000000);
    expect(savedBody?.VideoEncoder).toBe('OMX.qcom.video.encoder.avc');
    wrapper.unmount();
  });

  it('updates a device boolean through the compact switch and saves the selected value', async () => {
    let savedBody: Record<string, unknown> = {};
    apiFetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/devices') return jsonResponse([{ Id: 1, Name: 'Pixel' }]);
      if (options?.method === 'PUT') {
        savedBody = JSON.parse(String(options.body));
        return jsonResponse(savedBody);
      }
      return jsonResponse({ Video: true });
    });
    const wrapper = mount(DeviceSettingsView);
    await flushPromises();
    const toggle = wrapper.findAll<HTMLInputElement>('input[type="checkbox"]')[0]!;
    expect(toggle.element.checked).toBe(true);
    await toggle.setValue(false);
    await flushPromises();
    expect(savedBody.Video).toBe(false);
    wrapper.unmount();
  });

  async function setup() {
    let profile: Record<string, unknown> = { VideoBitRate: 8000000, AudioBitRate: 128000 };
    const writes: Record<string, unknown>[] = [];
    apiFetchMock.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === '/api/devices') return jsonResponse([{ Id: 1, Name: 'Pixel' }]);
      if (url === '/api/devices/1/encoders') return jsonResponse([
        { Type: 'video', Codec: 'h264', Encoder: 'avc' },
        { Type: 'video', Codec: 'h264', Encoder: 'avc' },
        { Type: 'video', Codec: 'h265', Encoder: 'hevc' },
        { Type: 'audio', Codec: 'opus', Encoder: 'opus' }
      ]);
      if (options?.method === 'PUT') {
        profile = JSON.parse(String(options.body));
        writes.push(profile);
      }
      if (options?.method === 'DELETE') profile = { Video: true };
      return jsonResponse(profile);
    });
    const wrapper = mount(DeviceSettingsView);
    await flushPromises();
    const field = (name: string) => wrapper.get(`[data-field="${name}"]`);
    const manual = async (name: string) => {
      await field(name).get('option[data-manual]').setValue();
      return field(name).get<HTMLInputElement>('input');
    };
    return { wrapper, writes, field, manual, profile };
  }

  it('filters encoders, keeps an empty draft open and saves only on Enter', async () => {
    const { wrapper, field, manual, writes } = await setup();
    const video = field('VideoEncoder');
    expect(video.findAll('option').map(option => option.text())).toEqual(['自动', 'avc', '手动输入…']);
    await field('AudioEncoder').get('select').setValue('opus');
    await flushPromises();
    const input = await manual('VideoEncoder');
    await input.setValue('draft');
    await input.setValue('');
    await input.trigger('keydown', { key: 'Backspace' });
    expect(video.find('input').exists()).toBe(true);
    expect(video.find('button').exists()).toBe(false);
    expect(writes).toHaveLength(1);
    await input.setValue('custom.avc');
    await input.trigger('keydown', { key: 'Enter' });
    await flushPromises();
    expect(writes[1]).toMatchObject({ AudioEncoder: 'opus', VideoEncoder: 'custom.avc' });
    expect(video.get<HTMLSelectElement>('select').element.value).toBe('custom.avc');
    await (await manual('VideoEncoder')).trigger('keydown', { key: 'Escape' });
    expect(writes).toHaveLength(2);
    wrapper.unmount();
  });

  it('converts display units and preserves external changes and unsubmitted text drafts', async () => {
    const { wrapper, field, writes, manual, profile } = await setup();
    profile.StayAwake = true;
    const size = field('CameraSize').get('input');
    await size.setValue('1920×1080');
    const input = await manual('VideoBitRate');
    expect(input.element.value).toBe('8');
    await input.setValue('0.0000001');
    await input.trigger('keydown', { key: 'Enter' });
    expect(field('VideoBitRate').find('[role="alert"]').exists()).toBe(true);
    expect(writes).toHaveLength(0);
    await input.setValue('6.5');
    await input.trigger('keydown', { key: 'Enter' });
    await field('AudioBitRate').get('select').setValue('96');
    await field('ScreenOffTimeout').get('select').setValue('30');
    await flushPromises();
    expect(writes[2]).toMatchObject({ StayAwake: true, CameraSize: '', VideoBitRate: 6500000, AudioBitRate: 96000, ScreenOffTimeout: 30000 });
    await field('CameraSize').get('button.primary').trigger('click');
    await flushPromises();
    expect(writes[3]?.CameraSize).toBe('1920x1080');
    await wrapper.get('.actions-row button').trigger('click');
    await flushPromises();
    expect(field('VideoBitRate').get<HTMLSelectElement>('select').element.value).toBe('');
    wrapper.unmount();
  });

  it('rolls back a rejected update without committing it in the following write', async () => {
    const { wrapper, writes, field, profile } = await setup();
    let rejectWrite!: (response: Response) => void;
    const response = new Promise<Response>(resolve => { rejectWrite = resolve; });
    apiFetchMock.mockResolvedValueOnce(jsonResponse(profile)).mockReturnValueOnce(response);
    await field('VideoBitRate').get('select').setValue('16');
    await field('MaxSize').get('select').setValue('1080');
    await flushPromises();
    expect(writes).toHaveLength(0);
    expect(wrapper.get<HTMLButtonElement>('.actions-row button').element.disabled).toBe(true);
    rejectWrite(new Response(null, { status: 500 }));
    await flushPromises();
    expect(writes[0]).toMatchObject({ VideoBitRate: 8000000, MaxSize: 1080 });
    expect(field('VideoBitRate').get<HTMLSelectElement>('select').element.value).toBe('8');
    wrapper.unmount();
  });

  it('waits for an outstanding write when reopening the same device', async () => {
    const { wrapper, field, profile } = await setup();
    let finish!: (response: Response) => void;
    const response = new Promise<Response>(resolve => { finish = resolve; });
    apiFetchMock.mockResolvedValueOnce(jsonResponse(profile)).mockReturnValueOnce(response);
    await field('VideoBitRate').get('select').setValue('4');
    await flushPromises();
    wrapper.unmount();

    const reopened = mount(DeviceSettingsView);
    await flushPromises();
    expect(reopened.find('.spinner').exists()).toBe(true);
    profile.VideoBitRate = 4000000;
    finish(jsonResponse(profile));
    await flushPromises();
    expect(reopened.get<HTMLSelectElement>('[data-field="VideoBitRate"] select').element.value).toBe('4');
    reopened.unmount();
  });

  it('keeps the current selection and draft when reset fails', async () => {
    const { wrapper, field, manual } = await setup();
    await (await manual('AudioBitRate')).setValue('96.5');
    apiFetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    await wrapper.get('.actions-row button').trigger('click');
    await flushPromises();
    expect(field('AudioBitRate').get<HTMLInputElement>('input').element.value).toBe('96.5');
    expect(field('VideoBitRate').get<HTMLSelectElement>('select').element.value).toBe('8');
    expect(wrapper.get<HTMLButtonElement>('.actions-row button').element.disabled).toBe(false);
    wrapper.unmount();
  });
});
