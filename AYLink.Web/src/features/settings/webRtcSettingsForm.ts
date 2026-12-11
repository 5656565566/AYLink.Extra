import type { WebRtcIceServerPayload, WebRtcNetworkSettingsPayload } from '../../services/webrtcSettings';

export interface WebRtcServerForm {
  id: string;
  type: 'stun' | 'turn';
  urlsText: string;
  username: string;
  credential: string;
}

export function createWebRtcServerForms() {
  let nextId = 0;

  function createWebRtcServerForm(server?: WebRtcIceServerPayload): WebRtcServerForm {
    const urls = server?.Urls ?? [];
    const hasCredential = !!(server?.Username || server?.Credential);
    const isTurn = urls.some((url) => url.toLowerCase().startsWith('turn:')) || hasCredential;
    nextId += 1;

    return {
      id: `webrtc-server-${nextId}`,
      type: isTurn ? 'turn' : 'stun',
      urlsText: urls.join('\n'),
      username: server?.Username ?? '',
      credential: server?.Credential ?? ''
    };
  }

  function createDefaultWebRtcServerForm(type: 'stun' | 'turn'): WebRtcServerForm {
    return { ...createWebRtcServerForm(), type };
  }

  return { createWebRtcServerForm, createDefaultWebRtcServerForm };
}

function isWebRtcServerDraft(server: WebRtcServerForm) {
  return server.urlsText.trim() === '';
}

export function mergeServerDrafts(savedServers: WebRtcServerForm[], currentServers: WebRtcServerForm[]) {
  const drafts = currentServers.filter(isWebRtcServerDraft);
  return drafts.length > 0 ? [...savedServers, ...drafts] : savedServers;
}

export function normalizeOptionalPort(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(numeric) || numeric < 1 || numeric > 65535) {
    return null;
  }

  return numeric;
}

export function normalizeWebRtcPayload(payload?: WebRtcNetworkSettingsPayload | null): WebRtcNetworkSettingsPayload {
  const normalizedPolicy = payload?.IceTransportPolicy === 'relay' ? 'relay' : 'all';
  const normalizedFallbackLocale = normalizeLocale(payload?.FallbackLocale);
  const seenServers = new Set<string>();
  const normalizedServers = (payload?.IceServers ?? [])
    .map((server) => {
      const urls = (server.Urls ?? [])
        .map((url) => url.trim())
        .filter(Boolean)
        .filter((url, index, list) => list.findIndex((item) => item.toLowerCase() === url.toLowerCase()) === index);

      if (urls.length === 0) {
        return null;
      }

      const normalizedServer = {
        Urls: urls,
        Username: server.Username?.trim() || null,
        Credential: server.Credential || null
      };

      const serverKey = `${[...urls].sort((a, b) => a.localeCompare(b)).join('\n')}||${normalizedServer.Username || ''}||${normalizedServer.Credential || ''}`;
      if (seenServers.has(serverKey)) {
        return null;
      }

      seenServers.add(serverKey);
      return normalizedServer;
    })
    .filter((server): server is NonNullable<typeof server> => server !== null);

  const normalizedHostCandidateIPs = (payload?.HostCandidateOverrideIPs ?? [])
    .map((ip) => ip.trim())
    .filter(Boolean)
    .filter((ip, index, list) => list.findIndex((item) => item.toLowerCase() === ip.toLowerCase()) === index);

  const normalizedPortMin = normalizeOptionalPort(payload?.HostCandidatePortMin);
  const normalizedPortMax = normalizeOptionalPort(payload?.HostCandidatePortMax);
  const hasValidPortRange = normalizedPortMin !== null && normalizedPortMax !== null && normalizedPortMin <= normalizedPortMax;
  const normalizedSinglePortMuxBindPort = normalizeOptionalPort(payload?.SinglePortMuxBindPort);
  const normalizedSinglePortMuxPublishPort = normalizeOptionalPort(payload?.SinglePortMuxPublishPort);
  const singlePortMuxEnabled = payload?.SinglePortMuxEnabled === true;

  return {
    IceTransportPolicy: normalizedPolicy,
    FallbackLocale: normalizedFallbackLocale,
    IceServers: normalizedServers,
    HostCandidateOverrideEnabled: payload?.HostCandidateOverrideEnabled === true,
    HostCandidateOverrideIPs: normalizedHostCandidateIPs,
    HostCandidatePortMin: singlePortMuxEnabled ? null : (hasValidPortRange ? normalizedPortMin : null),
    HostCandidatePortMax: singlePortMuxEnabled ? null : (hasValidPortRange ? normalizedPortMax : null),
    SinglePortMuxEnabled: singlePortMuxEnabled,
    SinglePortMuxBindPort: singlePortMuxEnabled ? normalizedSinglePortMuxBindPort : null,
    SinglePortMuxPublishPort: singlePortMuxEnabled ? (normalizedSinglePortMuxPublishPort ?? normalizedSinglePortMuxBindPort) : null
  };
}

function normalizeLocale(locale?: string | null) {
  const normalized = locale?.trim() ?? '';
  return /^[a-z]{2}-[A-Z]{2}$/.test(normalized) ? normalized : 'zh-CN';
}
