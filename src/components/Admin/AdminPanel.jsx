// src/components/Admin/AdminPanel.jsx

/*
  INSTRUCTIONS FOR ME (CHISOM):
  1. This is the Admin Panel – a dashboard for managing SynCorrazon.
  2. It includes: Announcements, Feedback, Reviews Manager.
  3. It's password-protected (AdminAuth) and only visible to me.
  4. It uses Firebase to read/write data.
*/

import React, { useState } from 'react';
import Announcements from './Announcements';
import FeedbackManager from './FeedbackManager';
import ReviewsManager from './ReviewsManager';
import SupportReportsManager from './SupportReportsManager';
import './Admin.css';

const AdminPanel = () => {
  const [activeTab, setActiveTab] = useState('announcements');

  return (
    <div className="admin-panel">
      <header className="admin-header">
        <h1>⚙️ SynCorrazon Admin</h1>
        <p className="admin-subtitle">Manage announcements, feedback, reviews, and user support</p>
      </header>

      <div className="admin-tabs">
        <button
          className={`admin-tab ${activeTab === 'announcements' ? 'active' : ''}`}
          onClick={() => setActiveTab('announcements')}
        >
          📢 Announcements
        </button>
        <button
          className={`admin-tab ${activeTab === 'feedback' ? 'active' : ''}`}
          onClick={() => setActiveTab('feedback')}
        >
          Feedback
        </button>
        <button
          className={`admin-tab ${activeTab === 'reviews' ? 'active' : ''}`}
          onClick={() => setActiveTab('reviews')}
        >
          ⭐ Reviews
        </button>
        <button
          className={`admin-tab ${activeTab === 'support' ? 'active' : ''}`}
          onClick={() => setActiveTab('support')}
        >
          Support reports
        </button>
      </div>

      <div className="admin-content">
        {activeTab === 'announcements' && <Announcements />}
        {activeTab === 'feedback' && <FeedbackManager />}
        {activeTab === 'reviews' && <ReviewsManager />}
        {activeTab === 'support' && <SupportReportsManager />}
      </div>
    </div>
  );
};

export default AdminPanel;