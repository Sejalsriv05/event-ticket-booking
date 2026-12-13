import { Calendar, MapPin, Pencil, PlusCircle, Trash2, Users } from 'lucide-react';
import { EventItem } from '../types/api';

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
}

const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/30',
  conference: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  sports: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  theatre: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
};

export function EventCard({
  event,
  isAdmin,
  onBook,
  onEdit,
  onDelete,
  onAddSeats,
}: EventCardProps) {
  const isStarted = new Date(event.dateTime).getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const bookDisabled = isStarted || isSoldOut;

  const badgeStyle =
    CATEGORY_STYLES[event.category.toLowerCase()] ||
    'bg-indigo-500/15 text-indigo-300 ring-indigo-500/30';

  const formattedDate = new Date(event.dateTime).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg transition hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ${badgeStyle}`}
          >
            {event.category}
          </span>
          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-300">
            {event.eventCode}
          </span>
        </div>

        <h3 className="mt-3 text-lg font-bold text-white">{event.name}</h3>

        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <span>{formattedDate}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            {isSoldOut ? (
              <span className="font-medium text-rose-400">Sold out</span>
            ) : (
              <span className={event.seatsAvailable <= 10 ? 'text-amber-300' : 'text-emerald-300'}>
                {event.seatsAvailable} seats available
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-5 border-t border-slate-800 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">Price per ticket</p>
            <p className="text-xl font-bold text-white">${event.ticketPrice.toFixed(2)}</p>
          </div>

          <button
            type="button"
            disabled={bookDisabled}
            onClick={() => onBook(event)}
            className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500 disabled:shadow-none"
          >
            {isStarted ? 'Started' : isSoldOut ? 'Sold Out' : 'Book'}
          </button>
        </div>

        {isAdmin && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3">
            <button
              type="button"
              onClick={() => onAddSeats(event)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-slate-800"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              Add Seats
            </button>
            <button
              type="button"
              onClick={() => onEdit(event)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(event)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
