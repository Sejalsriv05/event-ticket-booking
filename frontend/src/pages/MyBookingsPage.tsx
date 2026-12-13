import { useCallback, useEffect, useState } from 'react';
import { Calendar, MapPin, Ticket, XCircle } from 'lucide-react';
import { bookingsApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { BookingItem } from '../types/api';

interface MyBookingsPageProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export function MyBookingsPage({ onNotify }: MyBookingsPageProps) {
  const { token } = useAuth();
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  const loadBookings = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await bookingsApi.myBookings(token);
      setBookings(res.bookings);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load bookings', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function handleCancel(booking: BookingItem) {
    if (!token) return;
    setCancellingId(booking.id);
    try {
      await bookingsApi.cancel(token, booking.id);
      onNotify('Booking cancelled and tickets returned to availability');
      await loadBookings();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cancellation failed', 'error');
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Review your confirmed tickets and cancel reservations before an event begins.
        </p>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <Ticket className="mx-auto h-10 w-10 text-slate-600" />
          <p className="mt-3 text-base font-medium text-slate-300">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Reserve tickets from the Events page to see them listed here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const eventStarted = b.event
              ? new Date(b.event.dateTime).getTime() <= Date.now()
              : false;
            const canCancel = b.status === 'confirmed' && !eventStarted;

            return (
              <div
                key={b.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/80 p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${
                        b.status === 'confirmed'
                          ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30'
                          : 'bg-slate-700/40 text-slate-400 ring-slate-600/40'
                      }`}
                    >
                      {b.status}
                    </span>
                    {b.event && (
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
                        {b.event.eventCode}
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      Booked {new Date(b.bookedAt).toLocaleString()}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white">
                    {b.event?.name || `Event #${b.eventId}`}
                  </h3>

                  {b.event && (
                    <div className="flex flex-wrap gap-4 text-sm text-slate-400">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4" />
                        {b.event.venue}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4" />
                        {new Date(b.event.dateTime).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-5 border-t border-slate-800 pt-3 sm:border-t-0 sm:pt-0">
                  <div className="text-left sm:text-right">
                    <p className="text-xs text-slate-400">
                      {b.tickets} ticket{b.tickets > 1 ? 's' : ''}
                    </p>
                    <p className="text-xl font-bold text-white">${b.totalPrice.toFixed(2)}</p>
                  </div>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === b.id}
                      onClick={() => handleCancel(b)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <XCircle className="h-4 w-4" />
                      {cancellingId === b.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
