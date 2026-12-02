import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Play, RefreshCw, Youtube } from 'lucide-react';
import { fetchS8ulChessVideos } from '../services/api';

const S8UL_CHESS_URL = 'https://www.youtube.com/@s8ul_chess';

function formatRelativePublished(isoString, fallbackText) {
  if (!isoString) return fallbackText || 'Recent upload';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return fallbackText || 'Recent upload';

  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return mins <= 1 ? 'Just now' : `${mins}m ago`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function YoutubeSidebarPanel({ onSelectVideo }) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadVideos = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');

    try {
      const data = await fetchS8ulChessVideos({ refresh: forceRefresh });
      setVideos(Array.isArray(data?.videos) ? data.videos : []);
    } catch {
      setError('Could not load recent videos.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadVideos(false);
  }, [loadVideos]);

  return (
    <div className="rounded-xl bg-[#131318] border border-[#22222c] overflow-hidden">
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[#1f1f27] flex items-center justify-between gap-2 bg-[#16161d]">
        <a
          href={S8UL_CHESS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 min-w-0 group"
          title="Open S8UL Highlight on YouTube"
        >
          <span className="h-6 w-6 rounded-lg bg-red-500/15 border border-red-500/35 flex items-center justify-center shrink-0">
            <Youtube className="w-3.5 h-3.5 text-red-400" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-white truncate group-hover:text-red-300 transition-colors">
              S8UL Highlight
            </p>
            <p className="text-[10px] text-zinc-400 truncate">Recent Videos</p>
          </div>
        </a>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => loadVideos(true)}
            disabled={refreshing}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#22222b] transition-colors disabled:opacity-50"
            title="Refresh videos"
            aria-label="Refresh S8UL Highlight videos"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
          </button>
          <a
            href={S8UL_CHESS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-300 hover:bg-[#22222b] transition-colors"
            title="Visit YouTube channel"
            aria-label="Open S8UL Highlight YouTube channel"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Body */}
      <div className="p-2.5 space-y-2 max-h-[330px] overflow-y-auto">
        {loading ? (
          Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex gap-2.5 p-1.5 rounded-lg bg-[#181820] animate-pulse">
              <div className="w-20 h-12 rounded-md bg-zinc-800 shrink-0" />
              <div className="flex-1 space-y-1.5 py-0.5">
                <div className="h-2.5 bg-zinc-800 rounded w-full" />
                <div className="h-2.5 bg-zinc-800 rounded w-2/3" />
              </div>
            </div>
          ))
        ) : error || videos.length === 0 ? (
          <div className="p-3 text-center space-y-2">
            <p className="text-[11px] text-zinc-400">
              {error || 'No recent videos found right now.'}
            </p>
            <a
              href={S8UL_CHESS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 hover:bg-red-500/25 text-[11px] font-semibold text-red-300 transition-colors"
            >
              <Youtube className="w-3.5 h-3.5" />
              Watch S8UL Highlight
            </a>
          </div>
        ) : (
          videos.map((video) => (
            <div
              key={video.id}
              className="group flex items-start gap-2.5 p-1.5 rounded-lg bg-[#17171f]/80 hover:bg-[#1e1e28] border border-transparent hover:border-red-500/30 transition-colors"
            >
              <button
                type="button"
                onClick={() => onSelectVideo?.(video)}
                className="relative w-[88px] aspect-video rounded-md overflow-hidden bg-zinc-900 shrink-0 focus:outline-none focus:ring-1 focus:ring-emerald-400"
                title={`Watch: ${video.title}`}
              >
                <img
                  src={video.thumbnail}
                  alt={video.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
                <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <span className="h-6 w-6 rounded-full bg-red-600/95 flex items-center justify-center shadow">
                    <Play className="w-3 h-3 text-white fill-white ml-0.5" />
                  </span>
                </span>
              </button>

              <div className="min-w-0 flex-1 flex flex-col justify-between">
                <button
                  type="button"
                  onClick={() => onSelectVideo?.(video)}
                  className="text-left text-[11px] font-medium text-zinc-200 hover:text-white leading-snug line-clamp-2 transition-colors"
                  title={video.title}
                >
                  {video.title}
                </button>
                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="text-[10px] text-zinc-500 truncate">
                    {formatRelativePublished(video.publishedAt, video.publishedText)}
                  </span>
                  <a
                    href={video.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] text-zinc-500 hover:text-red-300 inline-flex items-center gap-0.5 shrink-0"
                    title="Open on YouTube"
                    aria-label={`Open ${video.title} on YouTube`}
                  >
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
