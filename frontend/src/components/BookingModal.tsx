import React, { useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { EventItem } from '../types/api';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onConfirm: (eventId: number, tickets: number) => Promise<void>;
}

export function BookingModal({ event, onClose, onConfirm }: BookingModalProps) {
  const [tickets, setTickets] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = (event.ticketPrice * tickets).toFixed(2);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onConfirm(event.id, tickets);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete booking');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs text-indigo-400">{event.eventCode}</p>
            <h2 className="mt-0.5 text-xl font-bold text-white">{event.name}</h2>
            <p className="text-sm text-slate-400">{event.venue}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-300">
              Number of tickets ({event.seatsAvailable} available)
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTickets((t) => Math.max(1, t - 1))}
                aria-label="Decrease tickets"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                max={event.seatsAvailable}
                value={tickets}
                onChange={(e) => setTickets(Math.max(1, Number(e.target.value) || 1))}
                className="w-24 rounded-xl border border-slate-700 bg-slate-950 py-2 text-center text-base font-semibold text-white focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setTickets((t) => Math.min(event.seatsAvailable, t + 1))}
                aria-label="Increase tickets"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
            <div className="flex justify-between text-sm text-slate-400">
              <span>
                {tickets} × ${event.ticketPrice.toFixed(2)}
              </span>
              <span className="text-lg font-bold text-white">${total}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {submitting ? 'Booking...' : `Confirm Booking ($${total})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
