import React from 'react';
import { AlertTriangle, Coins } from 'lucide-react';

export default function RoomEntryConfirmation({ entry, balance, onCancel, onProceed, processing = false }) {
  if (!entry) return null;

  const fee = Number(entry.entryFee);
  const currentBalance = Number(balance) || 0;
  const validFee = Number.isFinite(fee) && fee >= 0;
  const canAfford = validFee && currentBalance >= fee;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-entry-title"
        className="glass-card w-full max-w-md p-6 space-y-5 border border-white/15 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <h2 id="room-entry-title" className="font-display font-bold text-xl">Confirm room entry</h2>
            <p className="text-sm text-slate-400 mt-1">{entry.gameName}</p>
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.04] border border-white/10 p-4 space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Entry cost</span>
            <span className="font-bold text-amber-300">{validFee ? fee.toLocaleString() : 'Unavailable'} coins</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-slate-400">Wallet balance</span>
            <span>{currentBalance.toLocaleString()} coins</span>
          </div>
          <div className="flex justify-between gap-4 border-t border-white/10 pt-3">
            <span className="text-slate-300">Balance after entry</span>
            <span className={canAfford ? 'font-bold text-white' : 'font-bold text-rose-300'}>
              {validFee ? (currentBalance - fee).toLocaleString() : '—'} coins
            </span>
          </div>
        </div>

        {!canAfford && (
          <div className="flex items-center gap-2 text-sm text-rose-300" role="alert">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {validFee ? 'You do not have enough coins to enter this room.' : 'This room has an invalid entry cost.'}
          </div>
        )}

        <p className="text-xs text-slate-400">
          {fee > 0
            ? 'The entry cost will be deducted from your wallet when you proceed.'
            : 'No coins will be deducted for this room.'}
        </p>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={onCancel} disabled={processing} className="btn-secondary text-sm disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            onClick={onProceed}
            disabled={!canAfford || processing}
            className="btn-primary text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {processing ? 'Entering...' : 'Proceed'}
          </button>
        </div>
      </div>
    </div>
  );
}
