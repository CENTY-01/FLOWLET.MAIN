import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

export function useWalletSocket({ onReceived, onSent, onUpdated, onRequestIncoming, onRequestAccepted, onRequestDeclined }) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const callbacksRef = useRef({});
  callbacksRef.current = { onReceived, onSent, onUpdated, onRequestIncoming, onRequestAccepted, onRequestDeclined };

  useEffect(() => {
    const token = localStorage.getItem('flowlet_token');
    if (!token) return;

    const socket = io('/', { auth: { token }, path: '/socket.io' });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('wallet:received', (payload) => callbacksRef.current.onReceived?.(payload));
    socket.on('wallet:sent', (payload) => callbacksRef.current.onSent?.(payload));
    socket.on('wallet:updated', (payload) => callbacksRef.current.onUpdated?.(payload));
    socket.on('request:incoming', (payload) => callbacksRef.current.onRequestIncoming?.(payload));
    socket.on('request:accepted', (payload) => callbacksRef.current.onRequestAccepted?.(payload));
    socket.on('request:declined', (payload) => callbacksRef.current.onRequestDeclined?.(payload));

    return () => socket.disconnect();
  }, []);

  return { connected };
}
