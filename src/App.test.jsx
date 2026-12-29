import React from 'react';
import { render, screen } from '@testing-library/react';
import App from './App';
import { ToastProvider } from './components/common/ToastContainer';
import { useAuth } from './contexts/AuthContext';

// Real routing, route guards, pages and providers; only the external edges are faked.
jest.mock('./contexts/AuthContext', () => ({
  AuthProvider: ({ children }) => <>{children}</>,
  useAuth: jest.fn(),
}));
jest.mock('./services/firebase', () => ({ auth: {}, firestore: {}, storage: {} }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  onSnapshot: jest.fn(() => () => {}),
  orderBy: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
}));
jest.mock('./components/VideoPlayer/VideoPlayer', () => () => <div>Video player page</div>);

const signedOut = { currentUser: null, loading: false, sessionReady: false, login: jest.fn(), logout: jest.fn() };
const signedIn = {
  currentUser: { uid: 'u1', displayName: 'Tife' },
  loading: false,
  sessionReady: true,
  logout: jest.fn(),
};

const renderAt = (path) => {
  window.history.pushState({}, '', path);
  return render(
    <ToastProvider>
      <App />
    </ToastProvider>
  );
};

beforeEach(() => {
  useAuth.mockReturnValue(signedOut);
  localStorage.clear();
});

describe('public routes', () => {
  it('renders the landing page at /', () => {
    renderAt('/');
    expect(document.title).toMatch(/Watch YouTube Together/);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(expect.arrayContaining(['/signup', '/login']));
  });

  it('renders login', () => {
    renderAt('/login');
    expect(screen.getByText('Welcome back')).toBeInTheDocument();
  });

  it('renders signup', () => {
    renderAt('/signup');
    expect(screen.getByRole('heading', { name: 'Create account' })).toBeInTheDocument();
  });

  it('renders the 404 page for unknown routes', () => {
    renderAt('/definitely-not-a-page');
    expect(screen.getByText('Page Not Found')).toBeInTheDocument();
  });
});

describe('protected routes', () => {
  it.each(['/lobby', '/create-room', '/room/ABC234', '/settings', '/active-rooms', '/how-to'])(
    'redirect signed-out visitors from %s to the login page',
    (path) => {
      renderAt(path);
      expect(window.location.pathname).toBe('/login');
      expect(screen.getByText('Welcome back')).toBeInTheDocument();
    }
  );

  it('shows the lobby to a signed-in user', () => {
    useAuth.mockReturnValue(signedIn);
    renderAt('/lobby');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Welcome, Tife');
  });

  it('shows the create-room page to a signed-in user', () => {
    useAuth.mockReturnValue(signedIn);
    renderAt('/create-room');
    expect(screen.getByLabelText(/youtube video link/i)).toBeInTheDocument();
  });

  it('opens the room page for a signed-in user', () => {
    useAuth.mockReturnValue(signedIn);
    renderAt('/room/ABC234');
    expect(screen.getByText('Video player page')).toBeInTheDocument();
  });

  it('holds protected pages while the device session is not ready', () => {
    useAuth.mockReturnValue({ ...signedIn, sessionReady: false });
    renderAt('/lobby');
    expect(screen.getByLabelText('SynCorrazon is starting')).toBeInTheDocument();
  });

  it('sends the user back to the page they asked for after login', () => {
    renderAt('/room/ABC234');
    expect(window.location.pathname).toBe('/login');
  });
});

describe('admin routes', () => {
  it('show the admin sign-in form (not the panel) to non-admins', () => {
    renderAt('/admin3962');
    expect(screen.queryByText(/support reports/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in to admin/i })).toBeInTheDocument();
  });
});
