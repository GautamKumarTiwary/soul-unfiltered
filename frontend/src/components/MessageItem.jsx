import { useState } from 'react';
import { CornerUpLeft, Heart, SmilePlus, Trash2 } from 'lucide-react';
import { REACTION_EMOJIS } from '../utils/constants';
import { formatTime, getAvatarTone, getInitials, resolveMediaUrl } from '../utils/format';

export function MessageItem({
  message,
  currentVisitorId,
  onReply,
  onLike,
  onReact,
  onDelete,
  onOpenImage,
  onJumpToMessage,
  highlighted,
}) {
  const [showPicker, setShowPicker] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isOwn = message.visitorId === currentVisitorId;
  const likes = message.likes || [];
  const likedByMe = likes.includes(currentVisitorId);
  const reactions = (message.reactions || []).filter((r) => (r.visitorIds || []).length > 0);
  const mediaUrl = resolveMediaUrl(message.media);

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete(message._id);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      id={`msg-${message._id}`}
      className={`group animate-message-in px-3 sm:px-5 py-2 transition-colors rounded-xl ${
        highlighted
          ? 'bg-emerald-500/10 ring-1 ring-emerald-500/30'
          : 'hover:bg-[#131317]/80'
      }`}
    >
      <div className={`flex items-start gap-3 ${isOwn ? 'flex-row-reverse' : ''}`}>
        {/* Avatar Initials */}
        <div
          className={`h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-full border text-xs font-semibold flex items-center justify-center select-none ${getAvatarTone(
            message.senderName
          )}`}
        >
          {getInitials(message.senderName)}
        </div>

        {/* Message Column */}
        <div className={`flex flex-col max-w-[82%] sm:max-w-[72%] ${isOwn ? 'items-end' : 'items-start'}`}>
          {/* Sender + Timestamp */}
          <div className={`flex items-center gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
            <span className="text-xs font-semibold text-zinc-200">{message.senderName}</span>
            {isOwn && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                You
              </span>
            )}
            <span className="text-[11px] font-mono text-zinc-500">
              {formatTime(message.createdAt)}
            </span>
          </div>

          {/* Reply Context */}
          {message.replyTo && (
            <button
              type="button"
              onClick={() => onJumpToMessage?.(message.replyTo.messageId)}
              className={`mb-1.5 px-3 py-1.5 rounded-lg bg-[#17171d] border-l-2 border-emerald-500 text-left max-w-full hover:bg-[#1d1d24] transition-colors ${
                isOwn ? 'self-end' : 'self-start'
              }`}
            >
              <p className="text-[11px] font-medium text-emerald-400 truncate">
                Replying to {message.replyTo.senderName}
              </p>
              <p className="text-xs text-zinc-400 truncate max-w-[240px] sm:max-w-[340px]">
                {message.replyTo.textPreview ||
                  (message.replyTo.mediaType === 'video' ? 'Shared a video' : 'Shared an image')}
              </p>
            </button>
          )}

          {/* Bubble */}
          <div
            className={`rounded-2xl px-3.5 py-2.5 border backdrop-blur-sm ${
              isOwn
                ? 'bg-[#0e2018]/90 border-emerald-500/30 text-zinc-100 rounded-tr-sm'
                : 'bg-[#141419]/90 border-[#23232b] text-zinc-100 rounded-tl-sm'
            }`}
          >
            {message.text && (
              <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                {message.text}
              </p>
            )}

            {message.media && mediaUrl && (
              <div className={message.text ? 'mt-2.5' : ''}>
                {message.media.resourceType === 'image' ? (
                  <button
                    type="button"
                    onClick={() => onOpenImage(mediaUrl, `${message.senderName}'s image`)}
                    className="block rounded-xl overflow-hidden border border-[#272730] bg-black focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                  >
                    <img
                      src={mediaUrl}
                      alt={`Shared by ${message.senderName}`}
                      loading="lazy"
                      className="max-h-72 sm:max-h-80 w-auto object-cover hover:opacity-95 transition-opacity"
                    />
                  </button>
                ) : (
                  <div className="rounded-xl overflow-hidden border border-[#272730] bg-black max-w-sm">
                    <video
                      src={mediaUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full max-h-80 bg-black"
                    />
                    {typeof message.media.duration === 'number' && (
                      <div className="px-2.5 py-1 bg-[#101014] border-t border-[#222229] flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                        <span>MP4 Clip</span>
                        <span>{message.media.duration}s</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Likes, Reactions & Action Controls */}
          <div className={`relative flex flex-wrap items-center gap-1.5 mt-1.5 ${isOwn ? 'justify-end' : ''}`}>
            {/* Like Button */}
            <button
              type="button"
              onClick={() => onLike(message._id)}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                likedByMe
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-[#131318] border-[#23232b] text-zinc-400 hover:text-zinc-200 hover:border-zinc-600'
              }`}
              title="Like message"
            >
              <Heart className={`w-3 h-3 ${likedByMe ? 'fill-emerald-400 text-emerald-400' : ''}`} />
              {likes.length > 0 && <span className="font-mono text-[11px]">{likes.length}</span>}
            </button>

            {/* Existing Emoji Reactions */}
            {reactions.map((r) => {
              const reacted = r.visitorIds.includes(currentVisitorId);
              return (
                <button
                  key={r.emoji}
                  type="button"
                  onClick={() => onReact(message._id, r.emoji)}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs border transition-colors ${
                    reacted
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                      : 'bg-[#131318] border-[#23232b] text-zinc-300 hover:border-zinc-600'
                  }`}
                >
                  <span>{r.emoji}</span>
                  <span className="font-mono text-[11px]">{r.visitorIds.length}</span>
                </button>
              );
            })}

            {/* Add Reaction Toggle */}
            <button
              type="button"
              onClick={() => setShowPicker((prev) => !prev)}
              className="p-1 rounded-full text-zinc-500 hover:text-zinc-200 hover:bg-[#1a1a21] transition-colors"
              title="React"
              aria-label="Add reaction"
            >
              <SmilePlus className="w-3.5 h-3.5" />
            </button>

            {/* Reply */}
            <button
              type="button"
              onClick={() => onReply(message)}
              className="p-1 rounded-full text-zinc-500 hover:text-emerald-300 hover:bg-[#1a1a21] transition-colors"
              title="Reply"
              aria-label="Reply to message"
            >
              <CornerUpLeft className="w-3.5 h-3.5" />
            </button>

            {/* Delete Own Message */}
            {isOwn && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="p-1 rounded-full text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                title="Delete your message"
                aria-label="Delete your message"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Quick Reaction Popover */}
            {showPicker && (
              <div
                className={`absolute bottom-7 z-20 flex items-center gap-1 px-2 py-1.5 rounded-xl bg-[#16161c] border border-[#2a2a34] shadow-xl ${
                  isOwn ? 'right-0' : 'left-0'
                }`}
              >
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => {
                      onReact(message._id, emoji);
                      setShowPicker(false);
                    }}
                    className="w-7 h-7 rounded-lg hover:bg-[#24242d] flex items-center justify-center text-sm transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

