// src/components/common/ProtectedRoute.jsx

/*
  INSTRUCTIONS:
  1. This component wraps any page that requires a logged-in user.
  2. If a user is not logged in, it redirects them to the login page.
  3. If a user is logged in, it shows the page they requested.
  4. I need to use this in App.jsx to protect routes like /lobby, /create-room, /room/:roomId.
  5. It depends on useAuth() from AuthContext.jsx – that must be working first.
*/

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { currentUser, loading, sessionReady } = useAuth();
  const location = useLocation();

  // Hold protected pages until this device owns the account's session, so they never fire requests that would be refused.
  if (loading || (currentUser && !sessionReady)) {
    return (
      <div className="app-loading-screen" aria-label="SynCorrazon is starting">
        <span className="app-loading-wordmark">SynCorrazon</span>
        <span className="app-loading-indicator" aria-hidden="true" />
      </div>
    );
  }

  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
};

export default ProtectedRoute;
