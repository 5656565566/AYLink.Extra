import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import IceServerEditor from './IceServerEditor.vue';
import { createWebRtcServerForms } from '../webRtcSettingsForm';

vi.mock('../../../composables/useI18n', () => ({
  useI18n: () => ({ t: (_key: string, fallback: string) => fallback })
}));

describe('IceServerEditor', () => {
  it('leaves drafts in the owner and emits edits, additions, removals and expansion', async () => {
    const forms = createWebRtcServerForms();
    const servers = [forms.createDefaultWebRtcServerForm('stun'), forms.createDefaultWebRtcServerForm('turn')];
    const wrapper = mount(IceServerEditor, { props: { servers, expanded: false } });
    await wrapper.get('.webrtc-servers-header').trigger('click');
    expect(wrapper.emitted('update:expanded')).toEqual([[true]]);
    await wrapper.findAll('textarea')[1]!.setValue('turn:example.com');
    await wrapper.findAll('input')[0]!.setValue('username');
    expect(wrapper.emitted('update')).toEqual([[1, 'urlsText', 'turn:example.com'], [1, 'username', 'username']]);
    expect(servers[1]!.urlsText).toBe('');
    expect(servers[1]!.username).toBe('');
    await wrapper.findAll('.ui-button-add')[1]!.trigger('click');
    expect(wrapper.emitted('add')).toEqual([['turn']]);
    await wrapper.findAll('.webrtc-server-card__remove-btn')[1]!.trigger('click');
    expect(wrapper.emitted('remove')).toEqual([[1]]);
    expect(servers).toHaveLength(2);
    wrapper.unmount();
  });
});
