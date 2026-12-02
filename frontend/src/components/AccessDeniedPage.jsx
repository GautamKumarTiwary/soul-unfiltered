import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { BrandMark } from './BrandMark';

export function AccessDeniedPage({ onReturnHome }) {
  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#101013] border border-red-500/30 rounded-2xl p-7 text-center shadow-2xl">
        <div className="flex justify-center mb-4">
          <BrandMark size="lg" />
        </div>

        <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-red-400" />
        </div>

        <p className="text-xs font-mono uppercase tracking-widest text-red-400 mb-1">403 Forbidden</p>
        <h1 className="text-xl font-bold text-white">Access Denied</h1>
        <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
          You are not authorized to access this restricted administration area.
        </p>

        <button
          type="button"
          onClick={onReturnHome}
          className="mt-6 w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Public Chat
        </button>
      </div>
    </div>
  );
}
