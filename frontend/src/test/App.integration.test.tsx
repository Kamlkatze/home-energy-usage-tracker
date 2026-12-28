import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import type { AuthUser } from '../types';
import {
  ADMIN_USER_OTHER,
  AUTH_USER,
  adminApi,
  authApi,
  metaApi,
  metersApi,
} from './mocks/api';

type Marker = () => Promise<HTMLElement>;

const protectedRoutes: Array<{ path: string; marker: Marker }> = [
  { path: '/', marker: () => screen.findByRole('heading', { name: 'Strom' }) },
  { path: '/meters', marker: () => screen.findByRole('heading', { name: /Alle Zähler/ }) },
  { path: '/meters/new', marker: () => screen.findByRole('heading', { name: 'Neuer Zähler' }) },
  { path: '/meters/1', marker: () => screen.findByRole('heading', { name: 'Zählerdetails' }) },
  {
    path: '/readings/new',
    marker: () => screen.findByRole('heading', { name: 'Zählerstände eingeben' }),
  },
  { path: '/tariffs', marker: () => screen.findByRole('heading', { name: /Tarife/ }) },
  {
    path: '/tariffs/new',
    marker: () => screen.findByRole('heading', { name: 'Neuen Tarifzeitraum hinzufügen' }),
  },
  {
    path: '/advance-payments',
    marker: () => screen.findByRole('heading', { name: /Abschlagszahlungen/ }),
  },
  {
    path: '/advance-payments/new',
    marker: () => screen.findByRole('heading', { name: 'Neue Abschlagszahlung hinzufügen' }),
  },
  {
    path: '/years-overview',
    marker: () => screen.findByText(/Keine Zählerstände vorhanden\./),
  },
  {
    path: '/years/2024',
    marker: () => screen.findByText(/Keine Zählerdaten für das Jahr 2024/),
  },
  { path: '/custom-range', marker: () => screen.findByText('Individueller Zeitraum') },
  { path: '/backup-restore', marker: () => screen.findByText('Backup & Wiederherstellung') },
  { path: '/profile', marker: () => screen.findByRole('heading', { name: 'Passwort ändern' }) },
];

function renderApp(path: string) {
  window.history.replaceState({}, '', path);
  return render(<App />);
}

afterEach(() => {
  window.history.replaceState({}, '', '/');
});

describe('App lazy routes', () => {
  it('renders the public login through its own lazy boundary', async () => {
    renderApp('/login');

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });

  it.each(protectedRoutes)('renders the real lazy route $path', async ({ path, marker }) => {
    renderApp(path);

    expect(await marker()).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(window.location.pathname).toBe(path);
  });

  it('renders the admin lazy route for an administrator', async () => {
    renderApp('/admin/users');

    expect(await screen.findByTestId('admin-users-table')).toBeInTheDocument();
    expect(adminApi.listUsers).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});

describe('App navigation', () => {
  it('navigates with header links and dropdown menu items', async () => {
    const user = userEvent.setup();
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Strom' })).toBeInTheDocument();
    const navigation = screen.getByRole('navigation');

    await user.click(within(navigation).getByRole('link', { name: 'Jahresübersicht' }));
    expect(await screen.findByText(/Keine Zählerstände vorhanden\./)).toBeInTheDocument();
    expect(window.location.pathname).toBe('/years-overview');

    await user.click(within(navigation).getByRole('button', { name: 'Verwaltung' }));
    await user.click(within(navigation).getByRole('menuitem', { name: 'Tarife' }));
    expect(await screen.findByRole('heading', { name: /Tarife/ })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/tariffs');
    expect(within(navigation).queryByRole('menu')).not.toBeInTheDocument();
  });

  it('redirects an authenticated unknown deep link to the home page', async () => {
    renderApp('/does-not-exist?from=deep-link#missing');

    expect(await screen.findByRole('heading', { name: 'Strom' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(window.location.search).toBe('');
    expect(window.location.hash).toBe('');
  });
});

describe('App route guards', () => {
  it('waits for the session before loading a protected lazy route', async () => {
    let resolveSession!: (user: AuthUser) => void;
    const session = new Promise<AuthUser>((resolve) => {
      resolveSession = resolve;
    });
    vi.mocked(authApi.me).mockReturnValue(session);

    renderApp('/meters');

    expect(screen.getByLabelText('Lade Sitzung')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Alle Zähler/ })).not.toBeInTheDocument();
    expect(metersApi.getAll).not.toHaveBeenCalled();
    expect(metaApi.getMeta).not.toHaveBeenCalled();

    await act(async () => {
      resolveSession(AUTH_USER);
      await session;
    });

    expect(await screen.findByRole('heading', { name: /Alle Zähler/ })).toBeInTheDocument();
  });

  it('returns to the requested deep link including query and hash after login', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.me).mockRejectedValue(new Error('401'));
    renderApp('/meters/1?tab=readings#history');

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(metersApi.getById).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('Benutzername'), 'alice');
    await user.type(screen.getByLabelText('Passwort'), 'secret');
    await user.click(screen.getByRole('button', { name: 'Anmelden' }));

    expect(await screen.findByRole('heading', { name: 'Zählerdetails' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/meters/1');
    expect(window.location.search).toBe('?tab=readings');
    expect(window.location.hash).toBe('#history');
    expect(authApi.login).toHaveBeenCalledWith('alice', 'secret', undefined);
    expect(metersApi.getById).toHaveBeenCalledWith(1);
  });

  it('redirects an unauthenticated admin deep link to login without loading users', async () => {
    vi.mocked(authApi.me).mockRejectedValue(new Error('401'));
    renderApp('/admin/users');

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    expect(adminApi.listUsers).not.toHaveBeenCalled();
    expect(screen.queryByTestId('admin-users-table')).not.toBeInTheDocument();
  });

  it('redirects a non-admin away from the admin lazy route', async () => {
    vi.mocked(authApi.me).mockResolvedValue({ ...ADMIN_USER_OTHER, totp_enabled: false });
    renderApp('/admin/users');

    expect(await screen.findByRole('heading', { name: 'Strom' })).toBeInTheDocument();
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(adminApi.listUsers).not.toHaveBeenCalled();
    expect(screen.queryByTestId('admin-users-table')).not.toBeInTheDocument();
  });

  it('redirects to login when the session expires', async () => {
    renderApp('/');
    expect(await screen.findByRole('heading', { name: 'Strom' })).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    });

    expect(await screen.findByTestId('login-form')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
  });
});
