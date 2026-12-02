import React from 'react';
import './Admin.css';

// Admin access must be enforced by the backend using a verified Firebase
// identity and an admin role/custom claim. A password embedded in a React
// bundle is public to every visitor, so this route stays closed until that
// server-side authorization endpoint is implemented.
const AdminAuth = () => (
  <div className="admin-auth-container">
    <div className="admin-auth-card">
      <h1 className="admin-auth-title">🔐 Admin Access</h1>
      <p className="admin-auth-subtitle">
        Admin access is temporarily unavailable while secure server-side
        authorization is being configured.
      </p>
    </div>
  </div>
);

export default AdminAuth;
