import {
  BookingItem,
  EventFormValues,
  EventItem,
  EventSearchParams,
  User,
} from '../types/api';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || 'Request failed', response.status);
  }
  return data as T;
}

export const authApi = {
  login(email: string, password: string) {
    return apiRequest<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  register(name: string, email: string, password: string) {
    return apiRequest<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },
  me(token: string) {
    return apiRequest<{ user: User }>('/auth/me', {}, token);
  },
};

export const eventsApi = {
  list(token: string, includePast = false) {
    const query = includePast ? '?includePast=true' : '';
    return apiRequest<{ events: EventItem[] }>(`/events${query}`, {}, token);
  },
  search(token: string, params: EventSearchParams) {
    const sp = new URLSearchParams();
    if (params.q?.trim()) sp.set('q', params.q.trim());
    if (params.name?.trim()) sp.set('name', params.name.trim());
    if (params.venue?.trim()) sp.set('venue', params.venue.trim());
    if (params.category?.trim()) sp.set('category', params.category.trim());
    if (params.startDate) sp.set('startDate', new Date(params.startDate).toISOString());
    if (params.endDate) {
      const end = new Date(params.endDate);
      end.setHours(23, 59, 59, 999);
      sp.set('endDate', end.toISOString());
    }
    if (params.minPrice !== undefined && params.minPrice !== '') {
      sp.set('minPrice', params.minPrice);
    }
    if (params.maxPrice !== undefined && params.maxPrice !== '') {
      sp.set('maxPrice', params.maxPrice);
    }
    if (params.includePast) sp.set('includePast', 'true');

    const qs = sp.toString();
    return apiRequest<{ events: EventItem[] }>(
      qs ? `/events/search?${qs}` : '/events',
      {},
      token
    );
  },
  create(token: string, payload: EventFormValues) {
    return apiRequest<{ event: EventItem }>(
      '/events',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    );
  },
  update(token: string, id: number, payload: Partial<EventFormValues>) {
    return apiRequest<{ event: EventItem }>(
      `/events/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    );
  },
  remove(token: string, id: number) {
    return apiRequest<{ message: string }>(
      `/events/${id}`,
      { method: 'DELETE' },
      token
    );
  },
  addSeats(token: string, id: number, seats: number) {
    return apiRequest<{ event: EventItem }>(
      `/events/${id}/add-seats`,
      { method: 'POST', body: JSON.stringify({ seats }) },
      token
    );
  },
  book(token: string, id: number, tickets: number) {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(
      `/events/${id}/book`,
      { method: 'POST', body: JSON.stringify({ tickets }) },
      token
    );
  },
};

export const bookingsApi = {
  myBookings(token: string) {
    return apiRequest<{ bookings: BookingItem[] }>('/bookings/me', {}, token);
  },
  cancel(token: string, id: number) {
    return apiRequest<{ booking: BookingItem; event: EventItem }>(
      `/bookings/${id}/cancel`,
      { method: 'POST' },
      token
    );
  },
};
