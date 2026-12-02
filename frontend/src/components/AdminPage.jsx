import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Database,
  HardDrive,
  History,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  adminLogin,
  cleanupAllChat,
  cleanupDateChat,
  cleanupTodayChat,
  fetchAdminStats,
  verifyAdminSession,
} from '../services/adminApi';
import { formatFileSize } from '../utils/format';
import { BrandMark } from './BrandMark';

const ADMIN_TOKEN_KEY = 'soul_unfiltered_admin_token';

const ACTION_LABELS = {
  clear_today: 'Clear Today',
  clear_date: 'Clear Date',
  clear_all: 'Clear All',
};

export function AdminPage({ onRedirectAccessDenied, onNavigateHome }) {
  const [token, setToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || '');
  const [verifying, setVerifying] = useState(() => Boolean(sessionStorage.getItem(ADMIN_TOKEN_KEY)));
  const [authenticated, setAuthenticated] = useState(false);

  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [stats, setStats] = useState(null);
  const [cleanupHistory, setCleanupHistory] = useState([]);
  const [loadingStats, setLoadingStats] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [confirmToday, setConfirmToday] = useState(false);
  const [confirmDate, setConfirmDate] = useState(false);
  const [confirmAllText, setConfirmAllText] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [statusBanner, setStatusBanner] = useState(null);

  const handleUnauthorized = useCallback(() => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken('');
    setAuthenticated(false);
    onRedirectAccessDenied();
  }, [onRedirectAccessDenied]);

  const loadStats = useCallback(
    async (activeToken) => {
      setLoadingStats(true);
      try {
        const data = await fetchAdminStats(activeToken);
        setStats(data.stats);
        setCleanupHistory(data.cleanupHistory || []);
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          handleUnauthorized();
          return;
        }
        setStatusBanner({
          type: 'error',
          message: err?.response?.data?.error || 'Failed to load database statistics.',
        });
      } finally {
        setLoadingStats(false);
      }
    },
    [handleUnauthorized]
  );

  // Verify stored admin session token on mount
  useEffect(() => {
    if (!token) {
      setVerifying(false);
      setAuthenticated(false);
      return;
    }

    let active = true;
    verifyAdminSession(token)
      .then(() => {
        if (!active) return;
        setAuthenticated(true);
        setVerifying(false);
        loadStats(token);
      })
      .catch(() => {
        if (!active) return;
        setVerifying(false);
        handleUnauthorized();
      });

    return () => {
      active = false;
    };
  }, [token, handleUnauthorized, loadStats]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!password || loginLoading) return;

    setLoginLoading(true);
    setStatusBanner(null);
    try {
      const res = await adminLogin(password);
      sessionStorage.setItem(ADMIN_TOKEN_KEY, res.token);
      setPassword('');
      setToken(res.token);
      setAuthenticated(true);
      await loadStats(res.token);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        handleUnauthorized();
        return;
      }
      setStatusBanner({
        type: 'error',
        message: err?.response?.data?.error || 'Authentication failed.',
      });
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminLogout = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    setToken('');
    setAuthenticated(false);
    setStats(null);
    setCleanupHistory([]);
  };

  const runCleanup = async (actionKey, fn) => {
    setBusyAction(actionKey);
    setStatusBanner(null);
    try {
      const result = await fn();
      setStatusBanner({
        type: 'success',
        message: `Removed ${result.deletedMessages} message(s) and ${result.deletedMedia} media file(s).`,
      });
      setConfirmToday(false);
      setConfirmDate(false);
      setConfirmAllText('');
      await loadStats(token);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        handleUnauthorized();
        return;
      }
      setStatusBanner({
        type: 'error',
        message: err?.response?.data?.error || 'Cleanup action failed.',
      });
    } finally {
      setBusyAction('');
    }
  };

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-200 flex items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
          Verifying admin session...
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-[#101013] border border-[#24242c] rounded-2xl p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-5">
            <BrandMark size="lg" />
            <div>
              <div className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-400">
                  Restricted Area
                </span>
              </div>
              <h1 className="text-lg font-bold text-white">SOUL UNFILTERED Admin</h1>
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed mb-5">
            Main administrator authentication is required to access database management and chat
            cleanup controls. Unauthorized attempts are redirected.
          </p>

          {statusBanner && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {statusBanner.message}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="adminPassword"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-400 mb-2"
              >
                Admin Password
              </label>
              <input
                id="adminPassword"
                type="password"
                autoFocus
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full px-4 py-3 rounded-xl bg-[#18181d] border border-[#27272f] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/70 focus:ring-1 focus:ring-emerald-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={loginLoading || !password}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/30 disabled:text-zinc-400 text-zinc-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {loginLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Unlock Admin Console
                </>
              )}
            </button>
          </form>

          <button
            type="button"
            onClick={onNavigateHome}
            className="mt-4 w-full py-2 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            Back to Public Chat
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* Top Bar */}
      <header className="border-b border-[#1f1f26] bg-[#0e0e11] sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-white truncate">
                  SOUL UNFILTERED — Admin Console
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
                  Private
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate">
                Database Management & Chat Cleanup
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadStats(token)}
              disabled={loadingStats}
              className="px-3 py-1.5 rounded-xl bg-[#15151b] border border-[#262630] hover:border-emerald-500/40 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-emerald-400 ${loadingStats ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={onNavigateHome}
              className="px-3 py-1.5 rounded-xl bg-[#15151b] border border-[#262630] hover:border-zinc-500 text-xs font-medium text-zinc-300"
            >
              Public Chat
            </button>

            <button
              type="button"
              onClick={handleAdminLogout}
              className="px-3 py-1.5 rounded-xl bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 text-xs font-medium text-red-300 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {statusBanner && (
          <div
            className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between ${
              statusBanner.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
            }`}
          >
            <span>{statusBanner.message}</span>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              className="text-current opacity-70 hover:opacity-100 ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Database Statistics */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Database className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Database & Live Community Statistics
            </h2>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-4">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span>Total Messages</span>
                <MessageSquare className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold font-mono text-white">
                {stats ? stats.totalMessages.toLocaleString() : '—'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {stats ? `${stats.messagesToday} sent today (${stats.todayDate})` : 'Loading...'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-4">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span>Media Stored</span>
                <ImageIcon className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold font-mono text-white">
                {stats ? stats.totalMediaCount.toLocaleString() : '—'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {stats
                  ? `${stats.imagesCount} imgs • ${stats.videosCount} vids (${formatFileSize(stats.totalMediaBytes)})`
                  : 'Loading...'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-4">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span>Online Now</span>
                <Users className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold font-mono text-emerald-400">
                {stats ? stats.onlineCount : '—'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1">
                {stats ? `${stats.totalLikes.toLocaleString()} total message likes` : 'Loading...'}
              </p>
            </div>

            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-4">
              <div className="flex items-center justify-between text-zinc-400 text-xs mb-2">
                <span>MongoDB Storage</span>
                <HardDrive className="w-4 h-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold font-mono text-white">
                {stats ? formatFileSize(stats.dbStats?.dataSizeBytes || 0) : '—'}
              </p>
              <p className="text-[11px] text-zinc-500 mt-1 truncate">
                {stats
                  ? `DB: ${stats.dbStats?.databaseName || 'soul_unfiltered'} • Idx: ${formatFileSize(
                      stats.dbStats?.indexSizeBytes || 0
                    )}`
                  : 'Loading...'}
              </p>
            </div>
          </div>
        </section>

        {/* Chat Cleanup Controls */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <Trash2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Chat Cleanup & Database Controls
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Clear Today's Chat */}
            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Clear Today&apos;s Chat</h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  Deletes all messages and attached media sent today ({stats?.todayDate || 'today'}).
                  Connected users update immediately.
                </p>
              </div>

              <div className="mt-5">
                {!confirmToday ? (
                  <button
                    type="button"
                    disabled={Boolean(busyAction)}
                    onClick={() => setConfirmToday(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#18181f] hover:bg-[#22222c] border border-[#2c2c38] text-xs font-semibold text-zinc-100 transition-colors"
                  >
                    Clear Today&apos;s Messages
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction === 'today'}
                      onClick={() => runCleanup('today', () => cleanupTodayChat(token))}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      {busyAction === 'today' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Confirm Clear Today
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmToday(false)}
                      className="py-2.5 px-3 rounded-xl bg-[#1a1a22] text-xs text-zinc-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Clear Selected Date */}
            <div className="rounded-2xl bg-[#101014] border border-[#22222a] p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  Clear Selected Date
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  Choose any date to purge its messages and associated media files.
                </p>

                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setConfirmDate(false);
                  }}
                  className="mt-3 w-full px-3 py-2 rounded-xl bg-[#18181d] border border-[#282832] text-xs text-white focus:outline-none focus:border-emerald-500/60"
                />
              </div>

              <div className="mt-4">
                {!confirmDate ? (
                  <button
                    type="button"
                    disabled={Boolean(busyAction) || !selectedDate}
                    onClick={() => setConfirmDate(true)}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#18181f] hover:bg-[#22222c] border border-[#2c2c38] text-xs font-semibold text-zinc-100 transition-colors"
                  >
                    Clear {selectedDate}
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction === 'date'}
                      onClick={() => runCleanup('date', () => cleanupDateChat(token, selectedDate))}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      {busyAction === 'date' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Confirm {selectedDate}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDate(false)}
                      className="py-2.5 px-3 rounded-xl bg-[#1a1a22] text-xs text-zinc-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Clear All Chat */}
            <div className="rounded-2xl bg-[#101014] border border-red-500/25 p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-semibold text-red-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-400" />
                  Clear All Chat
                </h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                  Permanently deletes every message and uploaded media file from the database. Type{' '}
                  <span className="font-mono text-zinc-200">CLEAR ALL</span> to confirm.
                </p>

                <input
                  type="text"
                  value={confirmAllText}
                  onChange={(e) => setConfirmAllText(e.target.value)}
                  placeholder="Type CLEAR ALL"
                  className="mt-3 w-full px-3 py-2 rounded-xl bg-[#18181d] border border-[#2c2226] text-xs font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-red-500/60"
                />
              </div>

              <button
                type="button"
                disabled={busyAction === 'all' || confirmAllText !== 'CLEAR ALL'}
                onClick={() => runCleanup('all', () => cleanupAllChat(token, confirmAllText))}
                className="mt-4 w-full py-2.5 px-4 rounded-xl bg-red-500 hover:bg-red-400 disabled:bg-red-500/20 disabled:text-zinc-500 disabled:cursor-not-allowed text-zinc-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {busyAction === 'all' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Wipe All Chat History
              </button>
            </div>
          </div>
        </section>

        {/* Cleanup History */}
        <section>
          <div className="flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Cleanup History
            </h2>
          </div>

          <div className="rounded-2xl bg-[#101014] border border-[#22222a] overflow-hidden">
            {cleanupHistory.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-10">
                No cleanup actions recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#14141a] border-b border-[#22222a] text-zinc-400 uppercase tracking-wider text-[11px]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Action</th>
                      <th className="px-4 py-3 font-medium">Target Date</th>
                      <th className="px-4 py-3 font-medium">Messages Removed</th>
                      <th className="px-4 py-3 font-medium">Media Removed</th>
                      <th className="px-4 py-3 font-medium">Executed At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1b1b22]">
                    {cleanupHistory.map((log) => (
                      <tr key={log._id} className="hover:bg-[#141419]">
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                              log.action === 'clear_all'
                                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                                : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            }`}
                          >
                            {ACTION_LABELS[log.action] || log.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-zinc-300">
                          {log.targetDate || 'All Time'}
                        </td>
                        <td className="px-4 py-3 font-mono text-white">{log.deletedMessages}</td>
                        <td className="px-4 py-3 font-mono text-zinc-300">{log.deletedMedia}</td>
                        <td className="px-4 py-3 font-mono text-zinc-400">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
