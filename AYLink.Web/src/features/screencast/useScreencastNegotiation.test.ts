import { describe, expect, it, vi } from 'vitest';
import { createScreencastSessionRuntimeState } from './useScreencastSession';
import { useScreencastNegotiation } from './useScreencastNegotiation';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

function createHarness() {
  const runtime = createScreencastSessionRuntimeState();
  const peer = {
    connectionState: 'connected',
    signalingState: 'stable',
    localDescription: { type: 'offer', sdp: 'test-offer' },
    createOffer: vi.fn(async () => ({ type: 'offer', sdp: 'test-offer' })),
    setLocalDescription: vi.fn(async (): Promise<void> => undefined)
  };
  const socket = { readyState: WebSocket.OPEN, send: vi.fn() };
  runtime.peerConnection = peer as unknown as RTCPeerConnection;
  runtime.ws = socket as unknown as WebSocket;
  const options = {
    runtime,
    isAutoReconnectSuppressed: () => false,
    getDeviceId: () => 'device-1',
    getTabKey: () => 'tab-1',
    onIceRestartStarted: vi.fn(),
    scheduleReconnectFallback: vi.fn(),
    clearReconnectFallback: vi.fn()
  };
  return { runtime, peer, socket, options, negotiation: useScreencastNegotiation(options) };
}

describe('screencast negotiation', () => {
  it('sends a video offer and preserves the ICE restart state', async () => {
    const { negotiation, peer, socket, options } = createHarness();
    expect(await negotiation.tryVideoRenegotiation('stall')).toBe(true);
    expect(peer.createOffer).toHaveBeenCalledWith();
    expect(socket.send).toHaveBeenCalledWith(JSON.stringify(peer.localDescription));
    expect(options.onIceRestartStarted).not.toHaveBeenCalled();
    expect(options.scheduleReconnectFallback).not.toHaveBeenCalled();
  });

  it('starts one ICE restart and schedules its existing fallback', async () => {
    const { negotiation, peer, runtime, options } = createHarness();
    expect(await negotiation.tryIceRestart('network')).toBe(true);
    expect(await negotiation.tryIceRestart('duplicate')).toBe(true);
    expect(await negotiation.tryVideoRenegotiation('stall')).toBe(false);
    expect(peer.createOffer).toHaveBeenCalledOnce();
    expect(peer.createOffer).toHaveBeenCalledWith({ iceRestart: true });
    expect(runtime.isIceRestartInFlight).toBe(true);
    expect(options.onIceRestartStarted).toHaveBeenCalledOnce();
    expect(options.scheduleReconnectFallback).toHaveBeenCalledExactlyOnceWith('network');
  });

  it.each(['tryVideoRenegotiation', 'tryIceRestart'] as const)('does not apply a stale %s offer to a replacement peer', async (method) => {
    const { negotiation, peer, runtime, socket } = createHarness();
    const offer = deferred<{ type: string; sdp: string }>();
    peer.createOffer.mockReturnValueOnce(offer.promise);
    const pending = negotiation[method]('test');
    const replacement = { ...peer, setLocalDescription: vi.fn() };
    runtime.activeConnectionId++;
    runtime.peerConnection = replacement as unknown as RTCPeerConnection;
    offer.resolve({ type: 'offer', sdp: 'old-offer' });
    expect(await pending).toBe(false);
    expect(replacement.setLocalDescription).not.toHaveBeenCalled();
    expect(socket.send).not.toHaveBeenCalled();
  });

  it('does not send an old description through a replacement socket', async () => {
    const { negotiation, peer, runtime, socket } = createHarness();
    const description = deferred<void>();
    peer.setLocalDescription.mockReturnValueOnce(description.promise);
    const pending = negotiation.tryVideoRenegotiation('test');
    await Promise.resolve();
    const replacement = { readyState: WebSocket.OPEN, send: vi.fn() };
    runtime.ws = replacement as unknown as WebSocket;
    description.resolve();
    expect(await pending).toBe(false);
    expect(socket.send).not.toHaveBeenCalled();
    expect(replacement.send).not.toHaveBeenCalled();
  });

  it('does not clear a new ICE restart when the old offer fails', async () => {
    const { negotiation, peer, runtime, options } = createHarness();
    const offer = deferred<{ type: string; sdp: string }>();
    peer.createOffer.mockReturnValueOnce(offer.promise);
    const pending = negotiation.tryIceRestart('old');
    runtime.activeConnectionId++;
    runtime.isIceRestartInFlight = true;
    offer.reject(new Error('old offer failed'));
    expect(await pending).toBe(false);
    expect(runtime.isIceRestartInFlight).toBe(true);
    expect(options.clearReconnectFallback).not.toHaveBeenCalled();
    expect(options.scheduleReconnectFallback).not.toHaveBeenCalled();
  });
});
