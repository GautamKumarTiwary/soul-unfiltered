import { useState } from 'react';
import { ArrowRight, Loader2, MessageSquare, ShieldCheck, Users, Video } from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useSocket } from '../context/SocketContext';
import { BrandMark } from './BrandMark';

export function WelcomeScreen() {
  const { joinCommunity } = useSession();
  const { onlineCount, connected } = useSocket();
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError('Please enter a name with at least 2 characters.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await joinCommunity(trimmed);
    } catch (err) {
      if (!err?.response) {
        setError('Cannot connect to the chat server (port 5000). Make sure the backend and MongoDB are running.');
      } else {
        setError(err.response?.data?.error || err.message || 'Unable to join right now.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center justify-center px-4 pt-8 pb-48 sm:pb-12">
      <div className="w-full max-w-md">
        <div className="bg-[#101013] border border-[#24242b] rounded-2xl p-6 sm:p-8 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <BrandMark size="lg" />
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  SOUL <span className="text-emerald-400">UNFILTERED</span>
                </h1>
                <p className="text-xs text-zinc-400 mt-0.5">Welcome to the SOUL Family</p>
              </div>
            </div>

            <div
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-300"
              title="Live online community members"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'
                }`}
              />
              <span>{onlineCount} online</span>
            </div>
          </div>

          <p className="text-sm text-zinc-400 leading-relaxed mb-6">
            Jump straight into the live fan chat. Share match reactions, photos, and short clips with
            the SOUL community—no sign-up or password required.
          </p>

          {/* Entry Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="displayName" className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-2">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                autoFocus
                maxLength={24}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Enter your name"
                className="w-full px-4 py-3 rounded-xl bg-[#18181d] border border-[#27272f] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/70 focus:ring-1 focus:ring-emerald-500/40 transition-colors"
              />
              <div className="flex items-center justify-between mt-1.5">
                <span className="text-[11px] text-zinc-500">2–24 characters • Saved for this session</span>
                <span className="text-[11px] font-mono text-zinc-500">{name.trim().length}/24</span>
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || name.trim().length < 2}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/30 disabled:text-zinc-400 disabled:cursor-not-allowed text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Joining...
                </>
              ) : (
                <>
                  Join Community
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Feature Highlights */}
          <div className="mt-6 pt-5 border-t border-[#1e1e24] grid grid-cols-3 gap-2 text-center">
            <div className="px-2 py-2 rounded-lg bg-[#141418] border border-[#1f1f26]">
              <MessageSquare className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-[11px] text-zinc-300 font-medium">Real-time</p>
            </div>
            <div className="px-2 py-2 rounded-lg bg-[#141418] border border-[#1f1f26]">
              <Video className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-[11px] text-zinc-300 font-medium">Media & 30s Clips</p>
            </div>
            <div className="px-2 py-2 rounded-lg bg-[#141418] border border-[#1f1f26]">
              <Users className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-[11px] text-zinc-300 font-medium">Live Presence</p>
            </div>
          </div>
        </div>

        <p className="text-center text-[11px] text-zinc-500 mt-4 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500/80" />
          Be respectful • No spam • Reserved staff names are blocked
        </p>
      </div>
    </div>
  );
}

