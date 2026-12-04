import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const getSocketUrl = () => {
  if (process.env.REACT_APP_SOCKET_URL) return process.env.REACT_APP_SOCKET_URL;
  if (typeof window !== 'undefined') {
    const customBackend = localStorage.getItem('cyber_backend_url');
    if (customBackend) return customBackend.replace(/\/$/, '');
  }
  return 'http://localhost:5000';
};

const SOCKET_URL = getSocketUrl();

export const useSocket = () => {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    socketRef.current = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    const socket = socketRef.current;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('subscribe-alerts');
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('new-alert', (alert) => {
      setAlerts((prev) => [alert, ...prev].slice(0, 50)); // Keep last 50
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const clearAlerts = useCallback(() => setAlerts([]), []);
  const removeAlert = useCallback((id) => setAlerts((prev) => prev.filter((a) => a.id !== id)), []);

  return { connected, alerts, clearAlerts, removeAlert };
};
