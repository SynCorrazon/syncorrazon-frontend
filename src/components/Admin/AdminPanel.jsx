import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import Announcements from './Announcements';
import FeedbackManager from './FeedbackManager';
import ReviewsManager from './ReviewsManager';
import SupportReportsManager from './SupportReportsManager';
import AdminToolbar from './AdminToolbar';
import './Admin.css';

const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('support');
  const { logout } = useAuth();

  const sections = [
    { id: 'support', label: 'Support reports', description: 'Read user issues, update their status, and leave private admin notes.' },
    { id: 'announcements', label: 'Announcements', description: 'Publish or hide messages that appear to users.' },
    { id: 'feedback', label: 'Feedback', description: 'Review suggestions and mark feedback as handled.' },
    { id: 'reviews', label: 'Reviews', description: 'Approve, reject, or remove public user reviews.' },
  ];

  const activeSection = sections.find((section) => section.id === activeTab);

  return (
    <main className="admin-panel">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">SYN CORRAZON · CONTROL CENTRE</p>
          <h1>Admin dashboard</h1>
          <p className="admin-subtitle">Manage support, announcements, feedback, and reviews from one place.</p>
        </div>
        <div className="admin-header-actions">
          <AdminToolbar />
          <button type="button" className="admin-signout-btn" onClick={logout}>Sign out</button>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Admin sections">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            className={`admin-tab ${activeTab === section.id ? 'active' : ''}`}
            aria-current={activeTab === section.id ? 'page' : undefined}
            onClick={() => setActiveTab(section.id)}
          >
            {section.label}
          </button>
        ))}
      </nav>

      <div className="admin-section-intro">
        <h2>{activeSection.label}</h2>
        <p>{activeSection.description}</p>
      </div>

      <div className="admin-content">
        {activeTab === 'announcements' && <Announcements />}
        {activeTab === 'feedback' && <FeedbackManager />}
        {activeTab === 'reviews' && <ReviewsManager />}
        {activeTab === 'support' && <SupportReportsManager />}
      </div>
    </main>
  );
};

export default AdminPanel;
