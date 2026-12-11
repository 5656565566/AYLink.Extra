import { describe, expect, it } from 'vitest';
import { createWebRtcServerForms, mergeServerDrafts, normalizeWebRtcPayload } from './webRtcSettingsForm';

describe('WebRTC settings forms', () => {
  it('keeps unsaved drafts when server data is refreshed and gives forms distinct keys', () => {
    const forms = createWebRtcServerForms();
    const draft = forms.createDefaultWebRtcServerForm('turn');
    const saved = forms.createWebRtcServerForm({ Urls: ['turn:example.com'], Username: 'user' });
    expect(saved.id).not.toBe(draft.id);
    expect(saved.type).toBe('turn');
    expect(mergeServerDrafts([saved], [draft])).toEqual([saved, draft]);
  });

  it('normalizes addresses and credentials while dropping empty or duplicate servers', () => {
    const normalized = normalizeWebRtcPayload({
      IceServers: [
        { Urls: [' stun:example.com ', 'STUN:example.com', ''] },
        { Urls: ['stun:example.com'] },
        { Urls: ['   '] },
        { Urls: ['turn:example.com'], Username: ' user ', Credential: ' secret ' }
      ],
      HostCandidateOverrideIPs: [' example.com ', 'EXAMPLE.com', ''],
      FallbackLocale: 'invalid'
    });
    expect(normalized.IceServers).toEqual([
      { Urls: ['stun:example.com'], Username: null, Credential: null },
      { Urls: ['turn:example.com'], Username: 'user', Credential: ' secret ' }
    ]);
    expect(normalized.HostCandidateOverrideIPs).toEqual(['example.com']);
    expect(normalized.FallbackLocale).toBe('zh-CN');
  });

  it('keeps a valid UDP range and clears an invalid range', () => {
    expect(normalizeWebRtcPayload({ HostCandidatePortMin: 40000, HostCandidatePortMax: 40100 })).toMatchObject({
      HostCandidatePortMin: 40000, HostCandidatePortMax: 40100
    });
    expect(normalizeWebRtcPayload({ HostCandidatePortMin: 40100, HostCandidatePortMax: 40000 })).toMatchObject({
      HostCandidatePortMin: null, HostCandidatePortMax: null
    });
  });

  it('uses the bind port as the default published port in single port mode', () => {
    expect(normalizeWebRtcPayload({
      SinglePortMuxEnabled: true,
      SinglePortMuxBindPort: 40000,
      HostCandidatePortMin: 40001,
      HostCandidatePortMax: 40100
    })).toMatchObject({
      SinglePortMuxBindPort: 40000,
      SinglePortMuxPublishPort: 40000,
      HostCandidatePortMin: null,
      HostCandidatePortMax: null
    });
  });
});
