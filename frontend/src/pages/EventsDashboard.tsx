import { useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { eventsApi } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventFilters } from '../components/EventFilters';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/AuthContext';
import { EventFormValues, EventItem, EventSearchParams } from '../types/api';

interface EventsDashboardProps {
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const EMPTY_FILTERS: EventSearchParams = {
  q: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
  includePast: false,
};

export function EventsDashboard({ onNotify }: EventsDashboardProps) {
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [events, setEvents] = useState<EventItem[]>([]);
  const [filters, setFilters] = useState<EventSearchParams>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);

  const [bookingTarget, setBookingTarget] = useState<EventItem | null>(null);
  const [formTarget, setFormTarget] = useState<EventItem | null | undefined>(undefined);
  const [seatsTarget, setSeatsTarget] = useState<EventItem | null>(null);

  const loadEvents = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const hasSearchCriteria = Boolean(
        filters.q ||
          filters.category ||
          filters.startDate ||
          filters.endDate ||
          filters.minPrice ||
          filters.maxPrice
      );
      const res = hasSearchCriteria
        ? await eventsApi.search(token, filters)
        : await eventsApi.list(token, Boolean(filters.includePast));
      setEvents(res.events);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load events', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, filters, onNotify]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  async function handleBook(eventId: number, tickets: number) {
    if (!token) return;
    await eventsApi.book(token, eventId, tickets);
    onNotify(`Booked ${tickets} ticket${tickets > 1 ? 's' : ''} successfully!`);
    await loadEvents();
  }

  async function handleSaveEvent(values: EventFormValues) {
    if (!token) return;
    if (formTarget) {
      await eventsApi.update(token, formTarget.id, values);
      onNotify('Event updated successfully!');
    } else {
      await eventsApi.create(token, values);
      onNotify('Event created successfully!');
    }
    await loadEvents();
  }

  async function handleDelete(event: EventItem) {
    if (!token) return;
    if (!window.confirm(`Delete "${event.name}" (${event.eventCode})?`)) return;
    try {
      await eventsApi.remove(token, event.id);
      onNotify('Event deleted');
      await loadEvents();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleAddSeats(eventId: number, seats: number) {
    if (!token) return;
    await eventsApi.addSeats(token, eventId, seats);
    onNotify(`Added ${seats} seats`);
    await loadEvents();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Browse live concerts, tech conferences, sports, and theatre experiences.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setFormTarget(null)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4" />
            Add Event
          </button>
        )}
      </div>

      <EventFilters
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(EMPTY_FILTERS)}
      />

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-12 text-center">
          <p className="text-base font-medium text-slate-300">No events match your filters</p>
          <p className="mt-1 text-sm text-slate-500">
            Try clearing your search criteria or check back later for new listings.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {events.map((ev) => (
            <EventCard
              key={ev.id}
              event={ev}
              isAdmin={isAdmin}
              onBook={setBookingTarget}
              onEdit={(item) => setFormTarget(item)}
              onDelete={handleDelete}
              onAddSeats={setSeatsTarget}
            />
          ))}
        </div>
      )}

      {bookingTarget && (
        <BookingModal
          event={bookingTarget}
          onClose={() => setBookingTarget(null)}
          onConfirm={handleBook}
        />
      )}

      {formTarget !== undefined && (
        <EventFormModal
          initialEvent={formTarget}
          onClose={() => setFormTarget(undefined)}
          onSave={handleSaveEvent}
        />
      )}

      {seatsTarget && (
        <AddSeatsModal
          event={seatsTarget}
          onClose={() => setSeatsTarget(null)}
          onAddSeats={handleAddSeats}
        />
      )}
    </div>
  );
}
