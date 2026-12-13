import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();

describe('EventPulse Frontend SPA', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders login form by default and toggles to registration form', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /create an account/i }));
    expect(screen.getByRole('heading', { name: /create account/i })).toBeInTheDocument();
  });

  it('disables Book button for sold-out and started events, and hides admin buttons for standard users', async () => {
    localStorage.setItem('eventpulse_token', 'fake-user-token');

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return new Response(
          JSON.stringify({
            user: { id: 2, name: 'Alice', email: 'alice@example.com', role: 'user' },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/api/events')) {
        return new Response(
          JSON.stringify({
            events: [
              {
                id: 1,
                eventCode: 'UP-01',
                name: 'Available Concert',
                venue: 'Main Arena',
                category: 'concert',
                dateTime: futureDate,
                ticketPrice: 50,
                seatsAvailable: 12,
                createdAt: futureDate,
                updatedAt: futureDate,
              },
              {
                id: 2,
                eventCode: 'SO-01',
                name: 'Sold Out Show',
                venue: 'Small Club',
                category: 'concert',
                dateTime: futureDate,
                ticketPrice: 40,
                seatsAvailable: 0,
                createdAt: futureDate,
                updatedAt: futureDate,
              },
              {
                id: 3,
                eventCode: 'PS-01',
                name: 'Already Started Gala',
                venue: 'Old Hall',
                category: 'theatre',
                dateTime: pastDate,
                ticketPrice: 30,
                seatsAvailable: 10,
                createdAt: pastDate,
                updatedAt: pastDate,
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ bookings: [] }), { status: 200 });
    });
    vi.stubGlobal('fetch', mockFetch);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Available Concert')).toBeInTheDocument();
    });

    expect(screen.getByText('Sold Out Show')).toBeInTheDocument();
    expect(screen.getByText('Already Started Gala')).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book|sold out|started/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(bookButtons[2]).toBeDisabled();

    expect(screen.queryByRole('button', { name: /add event/i })).not.toBeInTheDocument();
  });

  it('shows Admin controls when logged in as admin', async () => {
    localStorage.setItem('eventpulse_token', 'fake-admin-token');

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.endsWith('/api/auth/me')) {
          return new Response(
            JSON.stringify({
              user: { id: 1, name: 'Admin', email: 'admin@eventhub.com', role: 'admin' },
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ events: [] }), { status: 200 });
      })
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /add event/i })).toBeInTheDocument();
    });
  });
});
