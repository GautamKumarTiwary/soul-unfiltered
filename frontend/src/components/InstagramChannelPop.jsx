import { useState } from 'react';
import { ChevronDown, ExternalLink, Radio } from 'lucide-react';
import { INSTAGRAM_CHANNEL_URL, SOUL_LOGO_URL } from '../assets/logo';

export function InstagramChannelPop({ isInChat = false }) {
  const [minimized, setMinimized] = useState(false);

  const positionClass = isInChat
    ? 'bottom-[74px] right-3 sm:right-5 lg:bottom-[86px] lg:right-[19.5rem]'
    : 'bottom-4 right-4 sm:bottom-6 sm:right-6';

  if (minimized) {
    return (
      <div className={`fixed ${positionClass} z-30`}>
        <div className="flex items-center gap-1.5 rounded-full bg-[#111218]/95 backdrop-blur-md border border-emerald-500/40 pl-1.5 pr-2 py-1 shadow-2xl">
          <a
            href={INSTAGRAM_CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 pr-1 text-xs font-semibold text-white hover:text-emerald-300 transition-colors"
          >
            <img
              src={SOUL_LOGO_URL}
              alt="SOUL UNFILTERED"
              className="h-6 w-6 rounded-full object-cover ring-1 ring-emerald-400/50 shrink-0"
            />
            <span>Instagram Channel</span>
            <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
          </a>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-[#1d1e26] transition-colors"
            title="Expand channel card"
            aria-label="Expand Instagram channel popup"
          >
            <Radio className="w-3.5 h-3.5 text-emerald-400" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed ${positionClass} z-30 w-72 sm:w-80 animate-message-in`}>
      <div className="rounded-2xl bg-[#111218]/95 backdrop-blur-md border border-emerald-500/35 p-3.5 shadow-2xl">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={SOUL_LOGO_URL}
              alt="SOUL UNFILTERED"
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  Official Broadcast
                </span>
              </div>
              <h3 className="text-xs font-bold text-white truncate mt-0.5">
                SOUL UNFILTERED Channel
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1e1f28] transition-colors shrink-0"
            title="Minimize to pill"
            aria-label="Minimize Instagram channel popup"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-zinc-400 mt-2 leading-relaxed">
          Join 2,700+ SOUL fans on our Instagram Broadcast Channel for match alerts & community drops.
        </p>

        <a
          href={INSTAGRAM_CHANNEL_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2.5 w-full py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>Join Instagram Channel</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}

