import { afterEach, describe, expect, it, vi } from 'vitest';
import { createScreencastSessionRuntimeState } from './useScreencastSession';
import { useScreencastSignalingReattach } from './useScreencastSignalingReattach';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

function createHarness() {
  const runtime = createScreencastSessionRuntimeState();
  runtime.peerConnection = { connectionState: 'connected' } as RTCPeerConnection;
  runtime.currentScrcpySessionId = 'session-1';
  const socket = { onopen: null as (() => void) | null };
  const constructor = vi.fn(function () { return socket; });
  Object.assign(constructor, { OPEN: 1, CONNECTING: 0 });
  vi.stubGlobal('WebSocket', constructor);
  const options = {
    runtime,
    isAutoReconnectSuppressed: () => false,
    getDeviceId: () => 'device-1',
    getTabKey: () => 'tab-1',
    requestSignalTicket: vi.fn(async () => ({ ticketResponse: new Response(JSON.stringify({ sessionId: 'session-1', ticket: 'ticket' })) })),
    buildSignalWebSocketBaseUrl: () => 'ws://localhost/webrtc',
    wireWebSocketEventHandlers: vi.fn(),
    onAttached: vi.fn(),
    persist: vi.fn()
  };
  return { runtime, socket, constructor, options, ...useScreencastSignalingReattach(options) };
}

afterEach(() => vi.unstubAllGlobals());

describe('signaling reattach ownership', () => {
  it('attaches a socket to the live peer and starts its heartbeat only on open', async () => {
    const h = createHarness();
    expect(await h.tryReattachSignaling('stall')).toBe(true);
    expect(h.options.requestSignalTicket).toHaveBeenCalledWith('session-1');
    expect(h.runtime.ws).toBe(h.socket);
    expect(h.options.onAttached).not.toHaveBeenCalled();
    h.socket.onopen?.();
    expect(h.options.onAttached).toHaveBeenCalledWith('device-1', 'session-1');
    expect(h.options.persist).toHaveBeenCalledTimes(2);
  });

  it('ignores credentials returned after stop', async () => {
    const h = createHarness();
    const response = deferred<{ ticketResponse: Response }>();
    h.options.requestSignalTicket.mockReturnValueOnce(response.promise);
    const pending = h.tryReattachSignaling('stall');
    h.runtime.activeConnectionId++;
    h.runtime.peerConnection = null;
    h.runtime.currentScrcpySessionId = '';
    response.resolve({ ticketResponse: new Response('{"ticket":"late","sessionId":"old"}') });
    expect(await pending).toBe(false);
    expect(h.constructor).not.toHaveBeenCalled();
    expect(h.runtime.currentScrcpySessionId).toBe('');
  });

  it('does not replace a socket installed while the response body was pending', async () => {
    const h = createHarness();
    const body = deferred<unknown>();
    h.options.requestSignalTicket.mockResolvedValueOnce({ ticketResponse: { ok: true, json: () => body.promise } as Response });
    const pending = h.tryReattachSignaling('stall');
    await Promise.resolve();
    const replacement = {} as WebSocket;
    h.runtime.ws = replacement;
    body.resolve({ ticket: 'late', sessionId: 'old' });
    expect(await pending).toBe(false);
    expect(h.runtime.ws).toBe(replacement);
    expect(h.runtime.currentScrcpySessionId).toBe('session-1');
    expect(h.constructor).not.toHaveBeenCalled();
  });

  it('allows only one concurrent response to install a socket', async () => {
    const h = createHarness();
    const first = deferred<{ ticketResponse: Response }>();
    h.options.requestSignalTicket.mockReturnValueOnce(first.promise);
    const pending = h.tryReattachSignaling('first');
    expect(await h.tryReattachSignaling('second')).toBe(true);
    first.resolve({ ticketResponse: new Response('{"ticket":"old"}') });
    expect(await pending).toBe(false);
    expect(h.constructor).toHaveBeenCalledOnce();
  });

  it('ignores socket open after the peer generation changes', async () => {
    const h = createHarness();
    await h.tryReattachSignaling('stall');
    h.runtime.activeConnectionId++;
    h.socket.onopen?.();
    expect(h.options.onAttached).not.toHaveBeenCalled();
    expect(h.options.persist).toHaveBeenCalledOnce();
  });
});
