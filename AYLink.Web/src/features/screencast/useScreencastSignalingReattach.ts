import type { ScreencastSessionRuntimeState, ScreencastSessionStartTicketResponse } from './useScreencastSession';
import { buildSignalWebSocketUrl } from './screencastSignaling';

interface ScreencastSignalingReattachOptions {
  runtime: ScreencastSessionRuntimeState;
  isAutoReconnectSuppressed: () => boolean;
  getDeviceId: () => string;
  getTabKey: () => string;
  requestSignalTicket: (sessionId: string) => Promise<ScreencastSessionStartTicketResponse>;
  buildSignalWebSocketBaseUrl: () => string;
  wireWebSocketEventHandlers: (connectionId: number, socket: WebSocket) => void;
  onAttached: (deviceId: string, sessionId: string) => void;
  persist: () => void;
}

export function useScreencastSignalingReattach(options: ScreencastSignalingReattachOptions) {
  const { runtime } = options;

  const tryReattachSignaling = async (reason: string) => {
    if (options.isAutoReconnectSuppressed() || !runtime.peerConnection || runtime.peerConnection.connectionState !== 'connected' || !options.getDeviceId() || !runtime.currentScrcpySessionId) {
      return false;
    }
    if (runtime.ws && (runtime.ws.readyState === WebSocket.OPEN || runtime.ws.readyState === WebSocket.CONNECTING)) {
      return runtime.ws.readyState === WebSocket.OPEN;
    }

    const peer = runtime.peerConnection;
    const previousSocket = runtime.ws;
    const connectionId = runtime.activeConnectionId;
    const deviceId = options.getDeviceId();
    const tabKey = options.getTabKey();
    const sessionId = runtime.currentScrcpySessionId;
    const isCurrentPeer = () => !options.isAutoReconnectSuppressed()
      && connectionId === runtime.activeConnectionId && runtime.peerConnection === peer
      && peer.connectionState === 'connected' && options.getDeviceId() === deviceId
      && options.getTabKey() === tabKey;
    const isCurrentRequest = () => isCurrentPeer() && runtime.ws === previousSocket
      && runtime.currentScrcpySessionId === sessionId;

    console.warn('[WebRTC] Attempting signaling reattach for active peer connection.', {
      reason, deviceId, tabKey, sessionId
    });

    try {
      const { ticketResponse } = await options.requestSignalTicket(sessionId);
      if (!isCurrentRequest()) return false;
      if (!ticketResponse.ok) {
        console.warn('[WebRTC] Signaling reattach ticket request failed.', {
          reason, status: ticketResponse.status, deviceId, tabKey, sessionId
        });
        return false;
      }

      const ticketPayload = await ticketResponse.json();
      if (!isCurrentRequest()) return false;
      const attachedSessionId = String(ticketPayload.sessionId ?? sessionId);
      const socket = new WebSocket(buildSignalWebSocketUrl(options.buildSignalWebSocketBaseUrl(), ticketPayload.ticket));
      runtime.currentScrcpySessionId = attachedSessionId;
      runtime.ws = socket;

      socket.onopen = () => {
        if (!isCurrentPeer() || runtime.ws !== socket || runtime.currentScrcpySessionId !== attachedSessionId) return;
        options.onAttached(deviceId, attachedSessionId);
        options.persist();
        console.info('[WebRTC] Signaling websocket reattached to the active peer connection.', {
          deviceId, tabKey, sessionId: attachedSessionId
        });
      };

      options.wireWebSocketEventHandlers(connectionId, socket);
      options.persist();
      return true;
    } catch (error) {
      if (!isCurrentPeer()) return false;
      console.error('Failed to reattach signaling websocket:', error);
      return false;
    }
  };

  return { tryReattachSignaling };
}
