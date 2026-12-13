import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { createCastConnectionSchedulerState, enableAutoReconnect } from './connectionScheduler';
import { createScreencastSessionRuntimeState, useScreencastSession, type UseScreencastSessionOptions } from './useScreencastSession';
import type { PersistedCastConnection } from '../../types/screencast';

function createResponse(payload: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: vi.fn(async () => payload)
  } as unknown as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function createPeerConnection(state: RTCPeerConnectionState = 'connected') {
  return {
    connectionState: state,
    close: vi.fn()
  } as unknown as RTCPeerConnection;
}

function createChannel(label: string) {
  return {
    label,
    close: vi.fn()
  } as unknown as RTCDataChannel;
}

function createPersistedConnection(overrides: Partial<PersistedCastConnection> = {}): PersistedCastConnection {
  return {
    tabKey: 'tab-1',
    deviceId: 'device-1',
    appPackageName: '',
    appDisplayName: '',
    newDisplay: false,
    sessionId: 'session-1',
    persistedAt: 1000,
    peerConnection: createPeerConnection('connected'),
    ws: null,
    dataChannel: createChannel('control'),
    metaControlChannel: createChannel('control-meta'),
    pointerMoveChannel: createChannel('pointer-move'),
    remoteTracks: new Map(),
    remoteVideoStream: new MediaStream(),
    remoteAudioStream: new MediaStream(),
    audioElement: document.createElement('audio'),
    pendingCandidates: [],
    ...overrides
  };
}

function createHarness(overrides: Partial<UseScreencastSessionOptions> = {}) {
  const runtime = createScreencastSessionRuntimeState();
  const schedulerState = createCastConnectionSchedulerState();
  const videoElement = { srcObject: null, pause: vi.fn() } as unknown as HTMLVideoElement;
  const audioElement = { srcObject: null, pause: vi.fn() } as unknown as HTMLAudioElement;
  const backgroundAudioElement = { srcObject: null } as unknown as HTMLAudioElement;
  const persistedConnections = new Map<string, PersistedCastConnection>();
  const socket = {
    onopen: null,
    onclose: null,
    send: vi.fn(),
    close: vi.fn()
  } as unknown as WebSocket;
  const previousWebSocket = globalThis.WebSocket;
  const WebSocketMock = vi.fn(function WebSocketMock() {
    return socket;
  });
  vi.stubGlobal('WebSocket', WebSocketMock);
  Object.assign(WebSocketMock, { OPEN: 1, CLOSING: 2 });

  const options: UseScreencastSessionOptions = {
    state: {
      isConnected: ref(false),
      isConnecting: ref(false),
      status: ref(''),
      videoStream: runtime.remoteVideoStream,
      audioStream: runtime.remoteAudioStream
    },
    controls: { sendAndroidCommand: vi.fn() },
    refs: {
      getStageElement: () => null,
      getVideoElement: () => videoElement,
      getAudioElement: () => audioElement
    },
    runtime,
    schedulerState,
    getActiveTabKey: () => 'tab-1',
    getDeviceId: () => 'device-1',
    getAppPackageName: () => '',
    getAppDisplayName: () => '',
    getIsNewDisplayMode: () => false,
    getCurrentStatusText: (key) => key,
    getAccessToken: () => 'token',
    redirectToLogin: vi.fn(),
    hasLiveConnection: () => !!runtime.peerConnection && runtime.peerConnection.connectionState !== 'closed',
    getSessionReleaseTarget: () => ({ deviceId: 'device-1', sessionId: '' }),
    getRestorableSessionId: () => '',
    setRestorableSessionId: vi.fn(),
    releaseCastSession: vi.fn(),
    refreshCastPage: vi.fn(),
    disposeAllPersistedConnections: vi.fn(() => persistedConnections.clear()),
    getPersistedConnection: (tabKey) => persistedConnections.get(tabKey) ?? null,
    disposePersistedConnection: vi.fn((tabKey) => persistedConnections.delete(tabKey)),
    persistCastConnectionSnapshot: vi.fn((tabKey, snapshot) => persistedConnections.set(tabKey, snapshot)),
    clearPersistedConnection: vi.fn((tabKey = 'tab-1') => persistedConnections.delete(tabKey)),
    wireBackgroundPersistedConnectionHandlers: vi.fn(),
    staleDisconnectedGraceMs: 12000,
    buildSignalWebSocketBaseUrl: () => 'ws://localhost/webrtc',
    requestSignalTicket: vi.fn(async () => ({ ticketResponse: createResponse({ sessionId: 'session-1', ticket: 'ticket 1' }) })),
    loadRtcConfiguration: vi.fn(async () => ({})),
    createPeerOfferSession: vi.fn(async (_configuration, offerOptions) => {
      const offerSession = {
        peerConnection: createPeerConnection('new'),
        channels: {
          controlChannel: createChannel('control'),
          metaControlChannel: createChannel('control-meta'),
          pointerMoveChannel: createChannel('pointer-move')
        },
        localDescription: { type: 'offer', sdp: 'offer-sdp' } as RTCSessionDescription
      };
      offerOptions?.beforeSetLocalDescription?.({
        peerConnection: offerSession.peerConnection,
        channels: offerSession.channels
      });
      return offerSession;
    }),
    wirePeerConnectionEventHandlers: vi.fn(),
    wireWebSocketEventHandlers: vi.fn(),
    setupControlChannel: vi.fn(),
    setupMetaControlChannel: vi.fn(),
    setupPointerMoveChannel: vi.fn(),
    clearStartConnectionState: vi.fn(() => {
      schedulerState.isStartConnectionInFlight = false;
      schedulerState.activeConnectionTargetKey = '';
    }),
    enableAutoReconnect: vi.fn(() => enableAutoReconnect(schedulerState)),
    scheduleReconnect: vi.fn(),
    resetSignalingDetachState: vi.fn(),
    resetVideoStreamWatchdogState: vi.fn(),
    stopFlexDisplayHeartbeat: vi.fn(),
    stopVideoStreamWatchdog: vi.fn(),
    clearPendingDisplayResize: vi.fn(),
    releaseInputMapping: vi.fn(),
    resetAllPointerState: vi.fn(),
    clearAllPointerState: vi.fn(),
    clearInputMappingPointerKeys: vi.fn(),
    clearPendingPointerControlPayloads: vi.fn(),
    stopVideoFrameCaptureLoop: vi.fn(),
    stopPointerControlFlushLoop: vi.fn(),
    stopPointerReleaseFlushLoop: vi.fn(),
    clearPendingIceRestartFallback: vi.fn(),
    clearPendingVideoRecovery: vi.fn(),
    clearPendingVideoStreamStallObservation: vi.fn(),
    clearPendingReconnect: vi.fn(),
    clearPendingStartConnection: vi.fn(),
    captureCurrentVideoFrame: vi.fn(),
    showLastFrameOverlayForTab: vi.fn(),
    releaseHidDevices: vi.fn(),
    cleanupMediaStream: vi.fn(),
    getPersistentAudioElement: () => backgroundAudioElement,
    scheduleResumeMediaPlayback: vi.fn(),
    startVideoFrameMonitor: vi.fn(),
    ...overrides
  };

  const session = useScreencastSession(options);
  return {
    session,
    options,
    runtime,
    schedulerState,
    socket,
    persistedConnections,
    videoElement,
    audioElement,
    backgroundAudioElement,
    restoreWebSocket: () => vi.stubGlobal('WebSocket', previousWebSocket)
  };
}

describe('useScreencastSession', () => {
  it('preserves resource identity and the shared track map across background detach and restore', () => {
    const harness = createHarness();
    try {
      const snapshot = createPersistedConnection({ ws: harness.socket });
      const track = { kind: 'video' } as MediaStreamTrack;
      snapshot.remoteTracks.set('video', track);
      snapshot.pendingCandidates.push({ candidate: 'candidate:1' });
      harness.persistedConnections.set('tab-1', snapshot);
      const sharedTracks = harness.runtime.remoteTracks;

      expect(harness.session.lifecycle.restore()).toBe(true);
      expect(harness.runtime.remoteTracks).toBe(sharedTracks);
      expect(sharedTracks.get('video')).toBe(track);
      const activeGeneration = harness.runtime.activeConnectionId;
      harness.session.lifecycle.stop(true);

      const background = harness.persistedConnections.get('tab-1')!;
      expect(harness.runtime.activeConnectionId).toBeGreaterThan(activeGeneration);
      expect(harness.runtime.peerConnection).toBeNull();
      expect(sharedTracks.size).toBe(0);
      expect(background.remoteTracks.get('video')).toBe(track);
      expect(background.pendingCandidates).toEqual([{ candidate: 'candidate:1' }]);
      expect(snapshot.peerConnection.close).not.toHaveBeenCalled();
      expect(harness.socket.close).not.toHaveBeenCalled();

      expect(harness.session.lifecycle.restore()).toBe(true);
      expect(harness.runtime.remoteTracks).toBe(sharedTracks);
      expect(sharedTracks.get('video')).toBe(track);
      expect(harness.runtime.peerConnection).toBe(snapshot.peerConnection);
      expect(harness.runtime.ws).toBe(snapshot.ws);
      expect(harness.runtime.dataChannel).toBe(snapshot.dataChannel);
      expect(harness.runtime.metaControlChannel).toBe(snapshot.metaControlChannel);
      expect(harness.runtime.pointerMoveChannel).toBe(snapshot.pointerMoveChannel);
      expect(harness.runtime.remoteVideoStream).toBe(snapshot.remoteVideoStream);
      expect(harness.runtime.remoteAudioStream).toBe(snapshot.remoteAudioStream);
      expect(harness.videoElement.srcObject).toBe(snapshot.remoteVideoStream);
      expect(harness.backgroundAudioElement.srcObject).toBe(snapshot.remoteAudioStream);

      harness.session.lifecycle.stop();
      expect(snapshot.peerConnection.close).toHaveBeenCalledOnce();
      expect(harness.socket.close).toHaveBeenCalledOnce();
      expect(snapshot.dataChannel?.close).toHaveBeenCalledOnce();
      expect(snapshot.metaControlChannel?.close).toHaveBeenCalledOnce();
      expect(snapshot.pointerMoveChannel?.close).toHaveBeenCalledOnce();
      expect(harness.persistedConnections.has('tab-1')).toBe(false);
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('ignores an old bootstrap failure while a replacement connection is active', async () => {
    const ticket = deferred<{ ticketResponse: Response }>();
    const harness = createHarness({
      requestSignalTicket: vi.fn()
        .mockReturnValueOnce(ticket.promise)
        .mockResolvedValueOnce({ ticketResponse: createResponse({ sessionId: 'new-session', ticket: 'new-ticket' }) })
    });
    try {
      const older = harness.session.lifecycle.start();
      await harness.session.lifecycle.start(true);
      const connectionId = harness.runtime.activeConnectionId;
      ticket.reject(new Error('old ticket failed'));
      await older;
      expect(harness.runtime.activeConnectionId).toBe(connectionId);
      expect(harness.runtime.currentScrcpySessionId).toBe('new-session');
      expect(harness.socket.close).not.toHaveBeenCalled();
      expect(harness.options.scheduleReconnect).not.toHaveBeenCalled();
      expect(harness.options.state.isConnecting.value).toBe(true);
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('does not install an offer that finishes after stop has closed its installed peer', async () => {
    const ready = deferred<void>();
    const installed = deferred<void>();
    const peerConnection = createPeerConnection('new');
    const harness = createHarness({
      createPeerOfferSession: async (_configuration, options) => {
        const channels = { controlChannel: createChannel('control'), metaControlChannel: createChannel('meta'), pointerMoveChannel: createChannel('move') };
        options?.beforeSetLocalDescription?.({ peerConnection, channels });
        installed.resolve();
        await ready.promise;
        return { peerConnection, channels, localDescription: null };
      }
    });
    try {
      await harness.session.lifecycle.start();
      const opening = harness.socket.onopen?.({} as Event);
      await installed.promise;
      harness.session.lifecycle.stop();
      ready.resolve();
      await opening;
      expect(harness.runtime.peerConnection).toBeNull();
      expect(peerConnection.close).toHaveBeenCalledOnce();
      expect(harness.socket.send).not.toHaveBeenCalled();
      expect(harness.options.scheduleReconnect).not.toHaveBeenCalled();
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('does not close a peer transferred to background while its offer is pending', async () => {
    const ready = deferred<void>();
    const installed = deferred<void>();
    const peerConnection = createPeerConnection('new');
    const harness = createHarness({
      createPeerOfferSession: async (_configuration, options) => {
        const channels = { controlChannel: createChannel('control'), metaControlChannel: createChannel('meta'), pointerMoveChannel: createChannel('move') };
        options?.beforeSetLocalDescription?.({ peerConnection, channels });
        installed.resolve();
        await ready.promise;
        return { peerConnection, channels, localDescription: null };
      }
    });
    try {
      await harness.session.lifecycle.start();
      const opening = harness.socket.onopen?.({} as Event);
      await installed.promise;
      harness.session.lifecycle.stop(true);
      ready.resolve();
      await opening;
      expect(harness.runtime.peerConnection).toBeNull();
      expect(harness.persistedConnections.get('tab-1')?.peerConnection).toBe(peerConnection);
      expect(peerConnection.close).not.toHaveBeenCalled();
      expect(harness.socket.send).not.toHaveBeenCalled();
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('does not resume a stopped start when its signal ticket arrives', async () => {
    const ticket = deferred<{ ticketResponse: Response }>();
    const harness = createHarness({ requestSignalTicket: () => ticket.promise });
    try {
      const pending = harness.session.lifecycle.start();
      harness.session.lifecycle.stop();
      ticket.resolve({ ticketResponse: createResponse({ sessionId: 'late-session', ticket: 'late-ticket' }) });
      await pending;
      expect(harness.runtime.ws).toBeNull();
      expect(harness.runtime.currentScrcpySessionId).toBe('');
      expect(harness.options.setRestorableSessionId).not.toHaveBeenCalled();
      expect(harness.options.state.isConnecting.value).toBe(false);
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('ignores a stale ticket body after another connection starts', async () => {
    const body = deferred<unknown>();
    const harness = createHarness({
      requestSignalTicket: vi.fn()
        .mockResolvedValueOnce({ ticketResponse: { ok: true, json: () => body.promise } as Response })
        .mockResolvedValueOnce({ ticketResponse: createResponse({ sessionId: 'new-session', ticket: 'new-ticket' }) })
    });
    try {
      const older = harness.session.lifecycle.start();
      await Promise.resolve();
      await harness.session.lifecycle.start(true);
      const currentSocket = harness.runtime.ws;
      body.resolve({ sessionId: 'old-session', ticket: 'old-ticket' });
      await older;
      expect(harness.runtime.currentScrcpySessionId).toBe('new-session');
      expect(harness.runtime.ws).toBe(currentSocket);
      expect(harness.options.setRestorableSessionId).not.toHaveBeenCalledWith('tab-1', 'old-session');
    } finally {
      harness.restoreWebSocket();
    }
  });

  it.each(['resolve', 'reject'] as const)('ignores %s of RTC configuration after stop', async (outcome) => {
    const configuration = deferred<RTCConfiguration>();
    const harness = createHarness({ loadRtcConfiguration: () => configuration.promise });
    try {
      await harness.session.lifecycle.start();
      const opening = harness.socket.onopen?.({} as Event);
      harness.session.lifecycle.stop();
      if (outcome === 'resolve') configuration.resolve({});
      else configuration.reject(new Error('old request failed'));
      await opening;
      expect(harness.options.createPeerOfferSession).not.toHaveBeenCalled();
      expect(harness.options.scheduleReconnect).not.toHaveBeenCalled();
      expect(harness.runtime.peerConnection).toBeNull();
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('does not install an offer prepared after the connection was stopped', async () => {
    const ready = deferred<void>();
    const peerConnection = createPeerConnection('new');
    const harness = createHarness({
      createPeerOfferSession: async (_configuration, options) => {
        await ready.promise;
        const channels = { controlChannel: createChannel('control'), metaControlChannel: createChannel('meta'), pointerMoveChannel: createChannel('move') };
        options?.beforeSetLocalDescription?.({ peerConnection, channels });
        return { peerConnection, channels, localDescription: null };
      }
    });
    try {
      await harness.session.lifecycle.start();
      const opening = harness.socket.onopen?.({} as Event);
      await Promise.resolve();
      harness.session.lifecycle.stop();
      ready.resolve();
      await opening;
      expect(harness.runtime.peerConnection).toBeNull();
      expect(peerConnection.close).toHaveBeenCalledOnce();
      expect(harness.options.setupControlChannel).not.toHaveBeenCalled();
      expect(harness.socket.send).not.toHaveBeenCalled();
      expect(harness.options.scheduleReconnect).not.toHaveBeenCalled();
    } finally {
      harness.restoreWebSocket();
    }
  });

  it('starts a connection and creates the offer when the websocket opens', async () => {
    const harness = createHarness();

    await harness.session.lifecycle.start();
    await harness.socket.onopen?.({} as Event);

    expect(harness.options.requestSignalTicket).toHaveBeenCalled();
    expect(harness.options.createPeerOfferSession).toHaveBeenCalled();
    expect(harness.options.setupControlChannel).toHaveBeenCalled();
    expect(harness.options.wirePeerConnectionEventHandlers).toHaveBeenCalledWith(harness.runtime.activeConnectionId, harness.runtime.peerConnection);
    expect(harness.socket.send).toHaveBeenCalledWith(JSON.stringify({ type: 'offer', sdp: 'offer-sdp' }));
    expect(harness.runtime.currentScrcpySessionId).toBe('session-1');
    harness.restoreWebSocket();
  });

  it('restores a persisted backend session after a page reload', async () => {
    const requestSignalTicket = vi.fn(async () => ({
      ticketResponse: createResponse({ sessionId: 'restored-session', ticket: 'ticket 1' })
    }));
    const setRestorableSessionId = vi.fn();
    const releaseCastSession = vi.fn();
    const harness = createHarness({
      getRestorableSessionId: () => 'restored-session',
      getSessionReleaseTarget: () => ({ deviceId: 'device-1', sessionId: 'restored-session' }),
      setRestorableSessionId,
      releaseCastSession,
      requestSignalTicket
    });

    await harness.session.lifecycle.start();

    expect(requestSignalTicket).toHaveBeenCalledWith('restored-session', { newPeerConnection: true });
    expect(releaseCastSession).not.toHaveBeenCalledWith('device-1', 'restored-session');
    expect(setRestorableSessionId).toHaveBeenCalledWith('tab-1', 'restored-session');
    harness.restoreWebSocket();
  });

  it('falls back to a fresh backend session when the restored lease expired', async () => {
    const requestSignalTicket = vi.fn()
      .mockResolvedValueOnce({ ticketResponse: createResponse({}, false, 400) })
      .mockResolvedValueOnce({ ticketResponse: createResponse({ sessionId: 'fresh-session', ticket: 'ticket 2' }) });
    const setRestorableSessionId = vi.fn();
    const harness = createHarness({
      getRestorableSessionId: () => 'expired-session',
      setRestorableSessionId,
      requestSignalTicket
    });

    await harness.session.lifecycle.start();

    expect(requestSignalTicket).toHaveBeenNthCalledWith(1, 'expired-session', { newPeerConnection: true });
    expect(requestSignalTicket).toHaveBeenNthCalledWith(2, '', { newPeerConnection: true });
    expect(setRestorableSessionId).toHaveBeenNthCalledWith(1, 'tab-1', '');
    expect(setRestorableSessionId).toHaveBeenNthCalledWith(2, 'tab-1', 'fresh-session');
    harness.restoreWebSocket();
  });

  it('restores active persisted snapshots into runtime state and media elements', () => {
    const harness = createHarness();
    harness.schedulerState.suppressAutoReconnect = true;
    const persisted = createPersistedConnection();
    harness.persistedConnections.set('tab-1', persisted);

    expect(harness.session.lifecycle.restore('tab-1')).toBe(true);
    expect(harness.schedulerState.suppressAutoReconnect).toBe(false);

    expect(harness.runtime.peerConnection).toBe(persisted.peerConnection);
    expect(harness.videoElement.srcObject).toBe(persisted.remoteVideoStream);
    expect(harness.audioElement.srcObject).toBeNull();
    expect(harness.backgroundAudioElement.srcObject).toBe(persisted.remoteAudioStream);
    expect(harness.options.wirePeerConnectionEventHandlers).toHaveBeenCalled();
    expect(harness.options.startVideoFrameMonitor).toHaveBeenCalledWith(1);
    harness.restoreWebSocket();
  });

  it('disposes stale persisted snapshots instead of restoring them', () => {
    const harness = createHarness();
    harness.persistedConnections.set('tab-1', createPersistedConnection({
      peerConnection: createPeerConnection('failed')
    }));

    expect(harness.session.lifecycle.restore('tab-1')).toBe(false);
    expect(harness.options.disposePersistedConnection).toHaveBeenCalledWith('tab-1');
    harness.restoreWebSocket();
  });

  it('preserves a live connection for background use before detaching the view', () => {
    const harness = createHarness();
    harness.runtime.peerConnection = createPeerConnection('connected');
    harness.runtime.dataChannel = createChannel('control');

    harness.session.lifecycle.stop(true, 'tab-1');

    expect(harness.options.captureCurrentVideoFrame).toHaveBeenCalledWith('tab-1');
    expect(harness.options.persistCastConnectionSnapshot).toHaveBeenCalled();
    expect(harness.options.wireBackgroundPersistedConnectionHandlers).toHaveBeenCalled();
    expect(harness.runtime.peerConnection).toBeNull();
    expect(harness.options.showLastFrameOverlayForTab).toHaveBeenCalled();
    harness.restoreWebSocket();
  });
});
