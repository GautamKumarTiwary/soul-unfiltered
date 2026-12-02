import { useMemo, useState } from 'react';
import { Search, Users } from 'lucide-react';
import { getAvatarTone, getInitials } from '../utils/format';

export function OnlineUsersPanel({ onlineCount, onlineUsers, currentVisitorId }) {
  const [query, setQuery] = useState('');

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return onlineUsers;
    return onlineUsers.filter((u) => u.displayName.toLowerCase().includes(q));
  }, [onlineUsers, query]);

  return (
    <div className="flex flex-col h-full bg-[#0e0e11]">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-[#1f1f26] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Online Members
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-mono font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          {onlineCount}
        </span>
      </div>

      {/* Filter input */}
      <div className="px-3 py-2.5 border-b border-[#1a1a21]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find online member..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#15151a] border border-[#24242c] text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1">
        {filteredUsers.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center py-8 px-4">
            {onlineUsers.length === 0 ? 'Connecting to presence...' : 'No matching fans online.'}
          </p>
        ) : (
          filteredUsers.map((user) => {
            const isYou = user.visitorId === currentVisitorId;
            return (
              <div
                key={user.visitorId}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl transition-colors ${
                  isYou ? 'bg-emerald-500/10 border border-emerald-500/20' : 'hover:bg-[#15151b]'
                }`}
              >
                <div className="relative shrink-0">
                  <div
                    className={`h-8 w-8 rounded-full border text-[11px] font-semibold flex items-center justify-center ${getAvatarTone(
                      user.displayName
                    )}`}
                  >
                    {getInitials(user.displayName)}
                  </div>
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0e0e11]"
                    title="Online"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-zinc-200 truncate">
                    {user.displayName}
                    {isYou && (
                      <span className="ml-1.5 text-[10px] text-emerald-400 font-semibold">(You)</span>
                    )}
                  </p>
                  <p className="text-[10px] text-emerald-400/80">Online</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

