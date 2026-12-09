import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const AdminAuth = ({ children }) => {
  const { currentUser } = useAuth();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      try {
        if (!currentUser) throw new Error('No authenticated user');
        const tokenResult = await currentUser.getIdTokenResult(true);
        if (active) setIsAdmin(tokenResult.claims.admin === true);
      } catch {
        if (active) setIsAdmin(false);
      } finally {
        if (active) setChecking(false);
      }
    };
    verify();
    return () => { active = false; };
  }, [currentUser]);

  if (checking) return <div className="loading-screen">Checking administrator access…</div>;
  if (!isAdmin) return <Navigate to="/lobby" replace />;
  return children;
};

export default AdminAuth;