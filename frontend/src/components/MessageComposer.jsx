import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Send, Smile, Video, X } from 'lucide-react';
import {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  COMPOSER_EMOJIS,
  MAX_IMAGE_SIZE_BYTES,
  MAX_MESSAGE_LENGTH,
  MAX_VIDEO_DURATION_SEC,
  MAX_VIDEO_SIZE_BYTES,
} from '../utils/constants';
import { formatFileSize, getVideoDuration } from '../utils/format';
import { uploadMediaFile } from '../services/api';

export function MessageComposer({
  visitorId,
  replyingTo,
  onCancelReply,
  onSendMessage,
  onTypingChange,
  disabled,
}) {
  const [text, setText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [videoDuration, setVideoDuration] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);
  const textareaRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (replyingTo) {
      textareaRef.current?.focus();
    }
  }, [replyingTo]);

  const clearSelectedMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl('');
    setVideoDuration(null);
    setUploadProgress(0);
    if (imageInputRef.current) imageInputRef.current.value = '';
    if (videoInputRef.current) videoInputRef.current.value = '';
  };

  const handleFileSelect = async (event, expectedKind) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');

    if (expectedKind === 'image') {
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        setError('Only JPG, PNG, and WebP images are allowed.');
        event.target.value = '';
        return;
      }
      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setError(`Image is too large. Max size is ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))}MB.`);
        event.target.value = '';
        return;
      }
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      setVideoDuration(null);
      return;
    }

    if (expectedKind === 'video') {
      if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
        setError('Only MP4 videos are allowed.');
        event.target.value = '';
        return;
      }
      if (file.size > MAX_VIDEO_SIZE_BYTES) {
        setError(`Video is too large. Max size is ${Math.round(MAX_VIDEO_SIZE_BYTES / (1024 * 1024))}MB.`);
        event.target.value = '';
        return;
      }

      try {
        const duration = await getVideoDuration(file);
        if (duration > MAX_VIDEO_DURATION_SEC + 0.4) {
          setError(`Video is ${Math.round(duration)}s long. Maximum allowed length is ${MAX_VIDEO_DURATION_SEC}s.`);
          event.target.value = '';
          return;
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setSelectedFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setVideoDuration(Math.round(duration * 10) / 10);
      } catch (err) {
        setError(err.message);
        event.target.value = '';
      }
    }
  };

  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    if (error) setError('');

    if (val.trim().length > 0) {
      onTypingChange?.(true);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        onTypingChange?.(false);
      }, 2500);
    } else {
      onTypingChange?.(false);
    }
  };

  const insertEmoji = (emoji) => {
    setText((prev) => `${prev}${emoji}`.slice(0, MAX_MESSAGE_LENGTH));
    setShowEmojiPicker(false);
    textareaRef.current?.focus();
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (sending || disabled) return;

    const trimmed = text.trim();
    if (!trimmed && !selectedFile) return;

    setError('');
    setSending(true);
    onTypingChange?.(false);

    try {
      let uploadedMedia = null;
      if (selectedFile) {
        uploadedMedia = await uploadMediaFile({
          file: selectedFile,
          visitorId,
          onProgress: (pct) => setUploadProgress(pct),
        });
      }

      await onSendMessage({
        text: trimmed,
        media: uploadedMedia,
        replyToId: replyingTo?._id || null,
      });

      setText('');
      clearSelectedMedia();
      onCancelReply?.();
    } catch (err) {
      setError(err?.response?.data?.error || err.message || 'Failed to send message.');
    } finally {
      setSending(false);
      setUploadProgress(0);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="border-t border-[#202027] bg-[#0e0e11] px-3 sm:px-5 py-3">
      {/* Error Banner */}
      {error && (
        <div className="mb-2.5 px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-red-300 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Reply Banner */}
      {replyingTo && (
        <div className="mb-2.5 px-3 py-2 rounded-xl bg-[#15151b] border border-[#262630] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-emerald-400">
              Replying to {replyingTo.senderName}
            </p>
            <p className="text-xs text-zinc-400 truncate">
              {replyingTo.text || (replyingTo.media?.resourceType === 'video' ? 'MP4 Video' : 'Image')}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#22222b]"
            aria-label="Cancel reply"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Media Preview before sending */}
      {selectedFile && previewUrl && (
        <div className="mb-2.5 p-2.5 rounded-xl bg-[#14141a] border border-[#262630] flex items-center gap-3">
          {selectedFile.type.startsWith('image/') ? (
            <img
              src={previewUrl}
              alt="Upload preview"
              className="h-16 w-16 rounded-lg object-cover border border-[#2b2b36] shrink-0"
            />
          ) : (
            <video
              src={previewUrl}
              muted
              playsInline
              className="h-16 w-24 rounded-lg object-cover border border-[#2b2b36] bg-black shrink-0"
            />
          )}

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-zinc-200 truncate">{selectedFile.name}</p>
            <p className="text-[11px] text-zinc-400 mt-0.5 font-mono">
              {formatFileSize(selectedFile.size)}
              {videoDuration !== null ? ` • ${videoDuration}s / ${MAX_VIDEO_DURATION_SEC}s max` : ''}
            </p>

            {sending && uploadProgress > 0 && (
              <div className="mt-2">
                <div className="h-1.5 w-full rounded-full bg-[#22222b] overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-[10px] font-mono text-emerald-400 mt-1">
                  Uploading... {uploadProgress}%
                </p>
              </div>
            )}
          </div>

          {!sending && (
            <button
              type="button"
              onClick={clearSelectedMedia}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#23232c]"
              aria-label="Remove media"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Composer Row */}
      <form onSubmit={handleSubmit} className="relative flex items-end gap-2">
        {/* Emoji Picker Popover */}
        {showEmojiPicker && (
          <div className="absolute bottom-14 left-0 z-30 p-2.5 rounded-xl bg-[#16161c] border border-[#2a2a35] shadow-2xl grid grid-cols-8 gap-1 w-64">
            {COMPOSER_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => insertEmoji(emoji)}
                className="h-8 w-8 rounded-lg hover:bg-[#252530] flex items-center justify-center text-base transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Hidden file inputs */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleFileSelect(e, 'image')}
        />
        <input
          ref={videoInputRef}
          type="file"
          accept="video/mp4"
          className="hidden"
          onChange={(e) => handleFileSelect(e, 'video')}
        />

        {/* Media & Emoji Toolbar */}
        <div className="flex items-center gap-1 pb-1">
          <button
            type="button"
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            disabled={sending}
            className="p-2 rounded-xl text-zinc-400 hover:text-emerald-400 hover:bg-[#18181f] transition-colors disabled:opacity-50"
            title="Insert emoji"
            aria-label="Insert emoji"
          >
            <Smile className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={sending}
            className="p-2 rounded-xl text-zinc-400 hover:text-emerald-400 hover:bg-[#18181f] transition-colors disabled:opacity-50"
            title="Share image (JPG, PNG, WebP)"
            aria-label="Upload image"
          >
            <ImageIcon className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            disabled={sending}
            className="p-2 rounded-xl text-zinc-400 hover:text-emerald-400 hover:bg-[#18181f] transition-colors disabled:opacity-50"
            title="Share short MP4 video (max 30s)"
            aria-label="Upload video"
          >
            <Video className="w-5 h-5" />
          </button>
        </div>

        {/* Text Input */}
        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={MAX_MESSAGE_LENGTH}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            disabled={sending || disabled}
            placeholder={selectedFile ? 'Add a caption (optional)...' : 'Message SOUL UNFILTERED...'}
            className="w-full resize-none rounded-xl bg-[#16161c] border border-[#262630] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 max-h-32 leading-5"
          />
          {text.length > MAX_MESSAGE_LENGTH - 150 && (
            <span className="absolute right-2.5 bottom-1.5 text-[10px] font-mono text-zinc-500">
              {text.length}/{MAX_MESSAGE_LENGTH}
            </span>
          )}
        </div>

        {/* Send Button */}
        <button
          type="submit"
          disabled={sending || disabled || (!text.trim() && !selectedFile)}
          className="h-10 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-[#1c1c24] disabled:text-zinc-600 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm flex items-center justify-center gap-1.5 transition-colors shrink-0"
          aria-label="Send message"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </div>
  );
}

