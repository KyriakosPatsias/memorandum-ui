import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUseAuth = vi.fn();
const mockGenerateContent = vi.fn();

vi.mock('react-oidc-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: vi.fn().mockImplementation(function () {
    return {
      models: {
        generateContent: mockGenerateContent,
      },
    };
  }),
}));

vi.mock('motion/react', () => {
  const stripMotionProps = ({
    initial: _initial,
    animate: _animate,
    exit: _exit,
    layout: _layout,
    transition: _transition,
    ...rest
  }: Record<string, unknown>) => rest;

  return {
    AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    motion: {
      div: (props: React.HTMLAttributes<HTMLDivElement> & Record<string, unknown>) => (
        <div {...stripMotionProps(props)} />
      ),
      aside: (props: React.HTMLAttributes<HTMLElement> & Record<string, unknown>) => (
        <aside {...stripMotionProps(props)} />
      ),
    },
  };
});

const sampleNotes = [
  {
    id: '1',
    title: 'Project Roadmap',
    content: 'Finalize Q1 architecture',
    category: 'Work Projects',
    createdOn: '2026-01-01T10:00:00.000Z',
    updatedOn: '2026-01-01T10:00:00.000Z',
    isFavorite: true,
  },
  {
    id: '2',
    title: 'Grocery List',
    content: 'Coffee beans and oat milk',
    category: 'Personal',
    createdOn: '2026-01-02T10:00:00.000Z',
    updatedOn: '2026-01-02T10:00:00.000Z',
    isFavorite: false,
  },
];

function createAuthState(overrides: Record<string, unknown> = {}) {
  return {
    isLoading: false,
    isAuthenticated: true,
    error: undefined,
    user: {
      access_token: 'test-token',
      profile: { email: 'user@example.com' },
    },
    signinRedirect: vi.fn(),
    removeUser: vi.fn(),
    ...overrides,
  };
}

describe('App', () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    mockUseAuth.mockReturnValue(createAuthState());
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => sampleNotes,
      })
    );
  });

  it('renders the Cognito sign-in screen when unauthenticated', async () => {
    const signinRedirect = vi.fn();
    mockUseAuth.mockReturnValue(
      createAuthState({
        isAuthenticated: false,
        user: null,
        signinRedirect,
      })
    );

    const { default: App } = await import('./App');
    render(<App />);

    const signInButton = screen.getByRole('button', { name: /sign in with cognito/i });
    expect(signInButton).toBeInTheDocument();

    await userEvent.click(signInButton);
    expect(signinRedirect).toHaveBeenCalledTimes(1);
  });

  it('displays an authentication error message when auth fails', async () => {
    mockUseAuth.mockReturnValue(
      createAuthState({
        isAuthenticated: false,
        error: new Error('Invalid OIDC configuration'),
      })
    );

    const { default: App } = await import('./App');
    render(<App />);

    expect(
      screen.getByText(/authentication error: invalid oidc configuration/i)
    ).toBeInTheDocument();
  });

  it('fetches and filters notes by search query and category', async () => {
    const { default: App } = await import('./App');
    render(<App />);

    expect(await screen.findByText('Project Roadmap')).toBeInTheDocument();
    expect(screen.getByText('Grocery List')).toBeInTheDocument();
    expect(screen.getByText('2 notes found')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/search through your notes/i);
    await userEvent.type(searchInput, 'coffee');

    expect(screen.queryByText('Project Roadmap')).not.toBeInTheDocument();
    expect(screen.getByText('Grocery List')).toBeInTheDocument();
    expect(screen.getByText('1 note found')).toBeInTheDocument();

    await userEvent.clear(searchInput);
    await userEvent.click(screen.getByRole('button', { name: /favorites/i }));

    expect(screen.getByText('Project Roadmap')).toBeInTheDocument();
    expect(screen.queryByText('Grocery List')).not.toBeInTheDocument();
  });

  it('creates, edits, and deletes notes via the API', async () => {
    const fetchMock = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      if (!init?.method || init.method === 'GET') {
        return { ok: true, json: async () => sampleNotes };
      }
      return { ok: true, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchMock);

    const { default: App } = await import('./App');
    render(<App />);

    expect(await screen.findByText('Project Roadmap')).toBeInTheDocument();

    // Create a new note -> opens focus modal
    await userEvent.click(screen.getByRole('button', { name: /^new note$/i }));

    const titleInput = await screen.findByPlaceholderText('Note Title');
    await userEvent.clear(titleInput);
    await userEvent.type(titleInput, 'Sprint Retrospective');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(await screen.findByText('Sprint Retrospective')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:8080/api/v1/notes',
      expect.objectContaining({ method: 'POST' })
    );

    // Select all and delete
    await userEvent.click(screen.getByLabelText(/select all/i));
    await userEvent.click(screen.getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(screen.getByText('0 notes found')).toBeInTheDocument();
    });
  });

  it('alerts when generating an AI note without GEMINI_API_KEY and generates when configured', async () => {
    const alertMock = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.stubEnv('GEMINI_API_KEY', '');

    const { default: App } = await import('./App');
    render(<App />);

    expect(await screen.findByText('Project Roadmap')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /ai generate/i }));
    expect(alertMock).toHaveBeenCalledWith('GEMINI_API_KEY is not configured in .env');

    vi.stubEnv('GEMINI_API_KEY', 'fake-gemini-key');
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
        title: 'AI Meeting Summary',
        content: 'Key action items from the architecture sync.',
      }),
    });

    await userEvent.click(screen.getByRole('button', { name: /ai generate/i }));

    expect(await screen.findByText('AI Meeting Summary')).toBeInTheDocument();
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it('supports Desktop Local Mode using window.electronAPI', async () => {
    vi.resetModules();
    window.electronAPI = {
      isDesktop: true,
      platform: 'darwin',
      storage: {
        getNotes: vi.fn().mockResolvedValue([sampleNotes[0]]),
        saveNotes: vi.fn().mockResolvedValue(true),
        createNote: vi.fn().mockImplementation(async (note) => note),
        updateNote: vi.fn().mockResolvedValue(null),
        deleteNote: vi.fn().mockResolvedValue(true),
      },
      exportMarkdown: vi.fn().mockResolvedValue({ success: true }),
      showNotification: vi.fn().mockResolvedValue(undefined),
      onMenuAction: vi.fn().mockReturnValue(() => {}),
    };

    mockUseAuth.mockReturnValue(
      createAuthState({
        isAuthenticated: false,
        user: null,
      })
    );

    const { default: DesktopApp } = await import('./App');
    render(<DesktopApp />);

    expect(await screen.findByText('Project Roadmap')).toBeInTheDocument();
    expect(screen.getByText('Local Storage')).toBeInTheDocument();
    expect(window.electronAPI.storage.getNotes).toHaveBeenCalledTimes(1);
  });

  it('uses runtime VITE_API_URL from window.__ENV__ when fetching notes', async () => {
    window.__ENV__ = {
      VITE_API_URL: 'https://api.runtime.example.com',
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => sampleNotes,
    });
    vi.stubGlobal('fetch', fetchMock);

    const { default: App } = await import('./App');
    render(<App />);

    expect(await screen.findByText('Project Roadmap')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.runtime.example.com/api/v1/notes',
      expect.any(Object)
    );
  });
});
