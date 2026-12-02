import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  LogOut,
  Radio,
  Shield,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { INSTAGRAM_CHANNEL_URL } from '../assets/logo';
import { CHAT_BG_URL } from '../assets/chatBackground';
import { useSession } from '../context/SessionContext';
import { useSocket } from '../context/SocketContext';
import { fetchMessages } from '../services/api';
import { formatDateDivider, getAvatarTone, getInitials } from '../utils/format';
import { BrandMark } from './BrandMark';
import { MediaLightbox } from './MediaLightbox';
import { MessageComposer } from './MessageComposer';
import { MessageItem } from './MessageItem';
import { OnlineUsersPanel } from './OnlineUsersPanel';

export function ChatLayout() {
  const { visitorId, displayName, leaveCommunity } = useSession();
  const { socket, connected, reconnecting, onlineCount, onlineUsers } = useSocket();

  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [typingUsers, setTypingUsers] = useState({});
  const [lightboxImage, setLightboxImage] = useState(null);
  const [mobileUsersOpen, setMobileUsersOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [unseenCount, setUnseenCount] = useState(0);
  const [highlightedId, setHighlightedId] = useState(null);
  const [toastError, setToastError] = useState('');

  const scrollContainerRef = useRef(null);
  const bottomSentinelRef = useRef(null);
  const isNearBottomRef = useRef(true);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    bottomSentinelRef.current?.scrollIntoView({ behavior });
    setUnseenCount(0);
    setShowScrollBottom(false);
  }, []);

  // Load initial message page
  useEffect(() => {
    let active = true;
    setLoadingInitial(true);

    fetchMessages({ limit: 40 })
      .then((data) => {
        if (!active) return;
        setMessages(data.messages || []);
        setHasMore(Boolean(data.hasMore));
        setNextCursor(data.nextCursor || null);
        requestAnimationFrame(() => {
          bottomSentinelRef.current?.scrollIntoView({ behavior: 'auto' });
        });
      })
      .catch(() => {
        if (active) setToastError('Failed to load recent messages.');
      })
      .finally(() => {
        if (active) setLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Subscribe to real-time socket message & typing events
  useEffect(() => {
    if (!socket) return undefined;

    const handleNewMessage = (incoming) => {
      setMessages((prev) => {
        if (prev.some((m) => m._id === incoming._id)) return prev;
        return [...prev, incoming];
      });

      if (isNearBottomRef.current || incoming.visitorId === visitorId) {
        requestAnimationFrame(() => scrollToBottom('smooth'));
      } else {
        setUnseenCount((c) => c + 1);
      }
    };

    const handleUpdatedMessage = (updated) => {
      setMessages((prev) => prev.map((m) => (m._id === updated._id ? updated : m)));
    };

    const handleDeletedMessage = ({ messageId }) => {
      setMessages((prev) => prev.filter((m) => m._id !== messageId));
      setReplyingTo((prev) => (prev?._id === messageId ? null : prev));
    };

      const handleTypingUpdate = ({ visitorId: typerId, displayName: typerName, isTyping }) => {
      if (!typerId || typerId === visitorId) return;
      setTypingUsers((prev) => {
        const next = { ...prev };
        if (isTyping) next[typerId] = typerName;
        else delete next[typerId];
        return next;
      });
    };

    const handleChatCleared = ({ scope, startIso, endIso } = {}) => {
      if (scope === 'all') {
        setMessages([]);
        setHasMore(false);
        setNextCursor(null);
        setReplyingTo(null);
        return;
      }
      if (startIso && endIso) {
        const startMs = new Date(startIso).getTime();
        const endMs = new Date(endIso).getTime();
        setMessages((prev) =>
          prev.filter((m) => {
            const t = new Date(m.createdAt).getTime();
            return t < startMs || t >= endMs;
          })
        );
      }
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:updated', handleUpdatedMessage);
    socket.on('message:deleted', handleDeletedMessage);
    socket.on('typing:update', handleTypingUpdate);
    socket.on('chat:cleared', handleChatCleared);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:updated', handleUpdatedMessage);
      socket.off('message:deleted', handleDeletedMessage);
      socket.off('typing:update', handleTypingUpdate);
      socket.off('chat:cleared', handleChatCleared);
    };
  }, [socket, visitorId, scrollToBottom]);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 140;
    isNearBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
    if (nearBottom) setUnseenCount(0);
  };

  const handleLoadOlder = async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    const el = scrollContainerRef.current;
    const prevScrollHeight = el ? el.scrollHeight : 0;

    setLoadingMore(true);
    try {
      const data = await fetchMessages({ before: nextCursor, limit: 40 });
      const older = data.messages || [];
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m._id));
        const uniqueOlder = older.filter((m) => !existingIds.has(m._id));
        return [...uniqueOlder, ...prev];
      });
      setHasMore(Boolean(data.hasMore));
      setNextCursor(data.nextCursor || null);

      requestAnimationFrame(() => {
        if (el) {
          const newScrollHeight = el.scrollHeight;
          el.scrollTop = newScrollHeight - prevScrollHeight;
        }
      });
    } catch {
      setToastError('Could not load older messages.');
    } finally {
      setLoadingMore(false);
    }
  };

  const emitWithAck = (event, payload) =>
    new Promise((resolve, reject) => {
      if (!socket || !connected) {
        reject(new Error('Not connected to server. Reconnecting...'));
        return;
      }
      socket.emit(event, payload, (res) => {
        if (res?.ok) resolve(res);
        else reject(new Error(res?.error || 'Request failed.'));
      });
    });

  const handleSendMessage = async ({ text, media, replyToId }) => {
    await emitWithAck('message:send', {
      visitorId,
      senderName: displayName,
      text,
      media,
      replyToId,
    });
  };

  const handleDeleteMessage = async (messageId) => {
    try {
      await emitWithAck('message:delete', { messageId, visitorId });
    } catch (err) {
      setToastError(err.message);
    }
  };

  const handleLikeMessage = async (messageId) => {
    try {
      await emitWithAck('message:like', { messageId, visitorId });
    } catch (err) {
      setToastError(err.message);
    }
  };

  const handleReactMessage = async (messageId, emoji) => {
    try {
      await emitWithAck('message:react', { messageId, visitorId, emoji });
    } catch (err) {
      setToastError(err.message);
    }
  };

  const handleTypingChange = (isTyping) => {
    if (!socket || !connected) return;
    socket.emit(isTyping ? 'typing:start' : 'typing:stop', { visitorId, displayName });
  };

  const handleJumpToMessage = (messageId) => {
    const target = document.getElementById(`msg-${messageId}`);
    if (!target) {
      setToastError('Original message is older than the currently loaded messages.');
      return;
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedId(messageId);
    setTimeout(() => setHighlightedId(null), 1600);
  };

  const typingList = Object.values(typingUsers);
  let typingText = '';
  if (typingList.length === 1) {
    typingText = `${typingList[0]} is typing...`;
  } else if (typingList.length === 2) {
    typingText = `${typingList[0]} and ${typingList[1]} are typing...`;
  } else if (typingList.length > 2) {
    typingText = `${typingList[0]} and ${typingList.length - 1} others are typing...`;
  }

  return (
    <div className="h-[100dvh] w-full bg-[#09090b] text-zinc-100 flex overflow-hidden">
      {/* LEFT SIDEBAR (Desktop) */}
      <aside className="hidden lg:flex lg:w-72 flex-col border-r border-[#1f1f26] bg-[#0e0e11] shrink-0">
        <div className="p-5 border-b border-[#1f1f26]">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                SOUL <span className="text-emerald-400">UNFILTERED</span>
              </h1>
              <p className="text-[11px] text-zinc-400">Public Fan Community</p>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between px-3 py-2 rounded-xl bg-[#141419] border border-[#22222a]">
            <span className="text-xs text-zinc-400 flex items-center gap-1.5">
              {connected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300 font-medium">Live Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                  <span className="text-amber-300 font-medium">
                    {reconnecting ? 'Reconnecting...' : 'Disconnected'}
                  </span>
                </>
              )}
            </span>
            <span className="text-xs font-mono text-zinc-300">{onlineCount} online</span>
          </div>
        </div>

        {/* Community Guidelines */}
        <div className="p-5 flex-1 overflow-y-auto space-y-4">
          <div className="rounded-xl bg-[#131318] border border-[#212129] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-200 mb-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              Community Guidelines
            </div>
            <ul className="text-xs text-zinc-400 space-y-2 leading-relaxed">
              <li>• Keep banter respectful with fellow SOUL fans.</li>
              <li>• Share JPG, PNG, WebP images & MP4 clips up to 30s.</li>
              <li>• No spam floods or impersonating staff names.</li>
              <li>• You can delete your own messages during this session.</li>
            </ul>
          </div>

          <a
            href={INSTAGRAM_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-xl bg-[#131318] border border-emerald-500/25 hover:border-emerald-500/50 p-4 transition-colors group"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-300 mb-1">
              <span className="flex items-center gap-1.5">
                <Radio className="w-4 h-4 text-emerald-400" />
                Instagram Broadcast
              </span>
              <ExternalLink className="w-3.5 h-3.5 opacity-70 group-hover:opacity-100" />
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Follow official SOUL UNFILTERED updates with 2,700+ members.
            </p>
          </a>
        </div>

        {/* Current Visitor Session Card */}
        <div className="p-4 border-t border-[#1f1f26] bg-[#0b0b0e]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`h-9 w-9 shrink-0 rounded-full border text-xs font-semibold flex items-center justify-center ${getAvatarTone(
                  displayName
                )}`}
              >
                {getInitials(displayName)}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  Active session
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={leaveCommunity}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1a1a22] transition-colors"
              title="Leave / Change name"
              aria-label="Leave chat"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* CENTER CHAT SECTION */}
      <main className="flex-1 min-w-0 flex flex-col bg-[#09090b] relative">
        {/* Top Bar */}
        <header className="h-14 shrink-0 px-4 sm:px-5 border-b border-[#1f1f26] bg-[#0e0e11]/95 backdrop-blur flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="lg:hidden">
              <BrandMark />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  SOUL UNFILTERED
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-medium text-emerald-300">
                  Live Chat
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                {connected ? 'Real-time fan community chat' : 'Reconnecting to live server...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mobile Online Drawer Trigger */}
            <button
              type="button"
              onClick={() => setMobileUsersOpen(true)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#15151b] border border-[#262630] text-xs font-medium text-zinc-200 hover:border-emerald-500/40"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span className="font-mono">{onlineCount}</span>
            </button>

            <button
              type="button"
              onClick={leaveCommunity}
              className="lg:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1a1a22]"
              title="Change name / Leave"
              aria-label="Leave chat"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Connection warning banner */}
        {!connected && (
          <div className="px-4 py-1.5 bg-amber-500/10 border-b border-amber-500/25 text-xs text-amber-300 text-center">
            Connection interrupted. Attempting to reconnect...
          </div>
        )}

        {/* Toast Error */}
        {toastError && (
          <div className="mx-4 mt-2 px-3.5 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-2">
            <span>{toastError}</span>
            <button type="button" onClick={() => setToastError('')}>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Subtle SOUL Team Chat Background */}
        <div
          className="pointer-events-none absolute inset-x-0 top-14 bottom-[68px] z-0 overflow-hidden select-none"
          aria-hidden="true"
        >
          <img
            src={CHAT_BG_URL}
            alt=""
            className="w-full h-full object-cover object-center opacity-[0.14] brightness-110 contrast-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090b]/80 via-[#09090b]/55 to-[#09090b]/85" />
        </div>

        {/* Messages Feed */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative z-10 flex-1 overflow-y-auto py-4 space-y-1"
        >
          {hasMore && (
            <div className="flex justify-center pb-3">
              <button
                type="button"
                onClick={handleLoadOlder}
                disabled={loadingMore}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#141419] border border-[#262630] hover:border-emerald-500/40 text-xs text-zinc-300 transition-colors disabled:opacity-50"
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                    Loading older messages...
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
                    Load older messages
                  </>
                )}
              </button>
            </div>
          )}

          {loadingInitial ? (
            <div className="h-full flex flex-col items-center justify-center text-zinc-500 gap-2 py-20">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
              <p className="text-xs">Loading SOUL UNFILTERED chat...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 py-20">
              <p className="text-sm font-medium text-zinc-300">No messages yet</p>
              <p className="text-xs text-zinc-500 mt-1">
                Be the first fan to drop a message, photo, or clip!
              </p>
            </div>
          ) : (
            messages.map((msg, index) => {
              const prev = messages[index - 1];
              const currentDay = formatDateDivider(msg.createdAt);
              const prevDay = prev ? formatDateDivider(prev.createdAt) : '';
              const showDateDivider = currentDay !== prevDay;

              return (
                <Fragment key={msg._id}>
                  {showDateDivider && (
                    <div className="flex items-center gap-3 px-5 py-3">
                      <div className="h-px flex-1 bg-[#1d1d24]" />
                      <span className="text-[11px] font-medium text-zinc-500 uppercase tracking-wider">
                        {currentDay}
                      </span>
                      <div className="h-px flex-1 bg-[#1d1d24]" />
                    </div>
                  )}
                  <MessageItem
                    message={msg}
                    currentVisitorId={visitorId}
                    onReply={(m) => setReplyingTo(m)}
                    onLike={handleLikeMessage}
                    onReact={handleReactMessage}
                    onDelete={handleDeleteMessage}
                    onOpenImage={(url, alt) => setLightboxImage({ url, alt })}
                    onJumpToMessage={handleJumpToMessage}
                    highlighted={highlightedId === msg._id}
                  />
                </Fragment>
              );
            })
          )}

          <div ref={bottomSentinelRef} className="h-2" />
        </div>

        {/* Scroll to latest floating button */}
        {(showScrollBottom || unseenCount > 0) && (
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs shadow-lg transition-colors"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            {unseenCount > 0 ? `${unseenCount} new` : 'Latest'}
          </button>
        )}

        {/* Typing Indicator */}
        <div className="relative z-10 h-5 px-4 sm:px-5 flex items-center bg-[#09090b]/90">
          {typingText && (
            <p className="text-[11px] text-emerald-400/90 animate-pulse truncate">{typingText}</p>
          )}
        </div>

        {/* Fixed Bottom Composer */}
        <div className="relative z-10">
          <MessageComposer
            visitorId={visitorId}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
            onSendMessage={handleSendMessage}
            onTypingChange={handleTypingChange}
            disabled={!connected}
          />
        </div>
      </main>

      {/* RIGHT SIDEBAR (Desktop Live Online Members) */}
      <aside className="hidden lg:block lg:w-72 border-l border-[#1f1f26] shrink-0">
        <OnlineUsersPanel
          onlineCount={onlineCount}
          onlineUsers={onlineUsers}
          currentVisitorId={visitorId}
        />
      </aside>

      {/* MOBILE ONLINE MEMBERS DRAWER */}
      {mobileUsersOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex justify-end">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileUsersOpen(false)}
          />
          <div className="relative z-50 w-72 max-w-[85vw] h-full bg-[#0e0e11] border-l border-[#24242c] flex flex-col">
            <div className="px-4 py-3 border-b border-[#1f1f26] flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                Community Presence
              </span>
              <button
                type="button"
                onClick={() => setMobileUsersOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1a1a22]"
                aria-label="Close online list"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <OnlineUsersPanel
                onlineCount={onlineCount}
                onlineUsers={onlineUsers}
                currentVisitorId={visitorId}
              />
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      <MediaLightbox
        url={lightboxImage?.url}
        alt={lightboxImage?.alt}
        onClose={() => setLightboxImage(null)}
      />
    </div>
  );
}
