import type { ComponentType } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import App from '../App';

const lazyModules = vi.hoisted(() => {
  let resolveHome!: (module: { default: ComponentType }) => void;
  let resolveLogin!: (module: { default: ComponentType }) => void;
  const home = new Promise<{ default: ComponentType }>((resolve) => {
    resolveHome = resolve;
  });
  const login = new Promise<{ default: ComponentType }>((resolve) => {
    resolveLogin = resolve;
  });
  return { home, login, resolveHome, resolveLogin };
});

vi.mock('../pages/Home', () => lazyModules.home);
vi.mock('../pages/Login', () => lazyModules.login);

afterEach(() => {
  window.history.replaceState({}, '', '/');
});

describe('App Suspense boundaries', () => {
  it('shows an accessible outer fallback while the login route loads', async () => {
    window.history.replaceState({}, '', '/login');
    render(<App />);

    expect(await screen.findByRole('status')).toHaveTextContent('Seite wird geladen …');
    expect(screen.queryByRole('banner')).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();

    await act(async () => {
      lazyModules.resolveLogin({ default: () => <div>Lazy login loaded</div> });
      await lazyModules.login;
    });

    expect(await screen.findByText('Lazy login loaded')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('keeps header, navigation and footer visible while a page loads', async () => {
    window.history.replaceState({}, '', '/');
    render(<App />);

    expect(await screen.findByRole('status')).toHaveTextContent('Seite wird geladen …');
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('navigation')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();

    await act(async () => {
      lazyModules.resolveHome({ default: () => <div>Lazy home loaded</div> });
      await lazyModules.home;
    });

    expect(await screen.findByText('Lazy home loaded')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });
});
