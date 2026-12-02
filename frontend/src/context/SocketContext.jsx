import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { SOCKET_URL } from '../utils/constants';
import { fetchPresence } from '../services/api';
import { useSession } from './SessionContext';

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const { visitorId, displayName, isJoined } = useSession();
  const socketRef = useRef(null);
  const [socketInstance, setSocketInstance] = useState(null);
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [onlineCount, setOnlineCount] = useState(0);
  const [onlineUsers, setOnlineUsers] = useState([]);

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    socketRef.current = socket;
    setSocketInstance(socket);

    socket.on('connect', () => {
      setConnected(true);
      setReconnecting(false);
      socket.emit('presence:get', (snapshot) => {
        if (snapshot) {
          setOnlineCount(snapshot.onlineCount ?? 0);
          setOnlineUsers(snapshot.users ?? []);
        }
      });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.io.on('reconnect_attempt', () => {
      setReconnecting(true);
    });

    socket.on('presence:update', (snapshot) => {
      if (!snapshot) return;
      setOnlineCount(snapshot.onlineCount ?? 0);
      setOnlineUsers(snapshot.users ?? []);
    });

    // Initial HTTP fallback so welcome screen displays count immediately even before socket completes handshake
    fetchPresence()
      .then((snapshot) => {
        if (snapshot) {
          setOnlineCount((prev) => (prev === 0 ? snapshot.onlineCount ?? 0 : prev));
          setOnlineUsers((prev) => (prev.length === 0 ? snapshot.users ?? [] : prev));
        }
      })
      .catch(() => {});

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Join or re-join presence when session is active or socket reconnects
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    const emitJoin = () => {
      if (isJoined && visitorId && displayName) {
        socket.emit('session:join', { visitorId, displayName }, (res) => {
          if (res?.ok) {
            setOnlineCount(res.onlineCount ?? 0);
            setOnlineUsers(res.users ?? []);
          }
        });
      }
    };

    if (connected && isJoined) {
      emitJoin();
    } else if (connected && !isJoined) {
      socket.emit('session:leave');
    }

    socket.on('connect', emitJoin);
    return () => {
      socket.off('connect', emitJoin);
    };
  }, [connected, isJoined, visitorId, displayName]);

  // Heartbeat every 15s so stale/crashed tabs expire and active tabs stay live
  useEffect(() => {
    if (!connected || !isJoined) return undefined;

    const interval = setInterval(() => {
      socketRef.current?.emit('presence:heartbeat', { visitorId });
    }, 15_000);

    return () => clearInterval(interval);
  }, [connected, isJoined, visitorId]);

  return (
    <SocketContext.Provider
      value={{
        socket: socketInstance,
        connected,
        reconnecting,
        onlineCount,
        onlineUsers,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside SocketProvider');
  return ctx;
}

