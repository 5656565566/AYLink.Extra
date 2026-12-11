import type { ScreencastSessionRuntimeState } from './useScreencastSession';

interface ScreencastNegotiationOptions {
  runtime: ScreencastSessionRuntimeState;
  isAutoReconnectSuppressed: () => boolean;
  getDeviceId: () => string;
  getTabKey: () => string;
  onIceRestartStarted: () => void;
  scheduleReconnectFallback: (reason: string) => void;
  clearReconnectFallback: () => void;
}

export function useScreencastNegotiation(options: ScreencastNegotiationOptions) {
  const { runtime } = options;

  const tryVideoRenegotiation = async (reason: string) => {
    if (options.isAutoReconnectSuppressed() || !runtime.peerConnection || !runtime.ws || runtime.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    if (runtime.peerConnection.connectionState !== 'connected' || runtime.peerConnection.signalingState !== 'stable') {
      return false;
    }
    if (runtime.isIceRestartInFlight) {
      return false;
    }
    const peer = runtime.peerConnection;
    const socket = runtime.ws;
    const connectionId = runtime.activeConnectionId;
    const isCurrent = () => connectionId === runtime.activeConnectionId
      && runtime.peerConnection === peer && runtime.ws === socket;

    console.warn('[WebRTC] Attempting non-destructive video renegotiation after confirmed browser video stall.', {
      reason,
      deviceId: options.getDeviceId(),
      tabKey: options.getTabKey(),
      sessionId: runtime.currentScrcpySessionId
    });

    try {
      const offer = await peer.createOffer();
      if (!isCurrent()) return false;
      await peer.setLocalDescription(offer);
      if (!isCurrent()) return false;
      if (!peer.localDescription || socket.readyState !== WebSocket.OPEN) {
        throw new Error('signaling socket not ready for video renegotiation');
      }
      socket.send(JSON.stringify(peer.localDescription));
      return true;
    } catch (error) {
      if (!isCurrent()) return false;
      console.error('Video renegotiation failed:', error);
      return false;
    }
  };

  const tryIceRestart = async (reason: string) => {
    if (options.isAutoReconnectSuppressed() || !runtime.peerConnection || !runtime.ws || runtime.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    if (runtime.peerConnection.signalingState !== 'stable') {
      return false;
    }
    if (runtime.isIceRestartInFlight) {
      return true;
    }
    const peer = runtime.peerConnection;
    const socket = runtime.ws;
    const connectionId = runtime.activeConnectionId;
    const isCurrent = () => connectionId === runtime.activeConnectionId
      && runtime.peerConnection === peer && runtime.ws === socket;

    runtime.isIceRestartInFlight = true;
    options.onIceRestartStarted();
    console.warn('[WebRTC] Attempting ICE restart:', {
      reason,
      deviceId: options.getDeviceId(),
      tabKey: options.getTabKey()
    });

    try {
      const offer = await peer.createOffer({ iceRestart: true });
      if (!isCurrent()) return false;
      await peer.setLocalDescription(offer);
      if (!isCurrent()) return false;
      if (!peer.localDescription || socket.readyState !== WebSocket.OPEN) {
        throw new Error('signaling socket not ready for ICE restart');
      }
      socket.send(JSON.stringify(peer.localDescription));
      options.scheduleReconnectFallback(reason);
      return true;
    } catch (error) {
      if (!isCurrent()) return false;
      console.error('ICE restart failed:', error);
      runtime.isIceRestartInFlight = false;
      options.clearReconnectFallback();
      return false;
    }
  };

  return { tryVideoRenegotiation, tryIceRestart };
}
