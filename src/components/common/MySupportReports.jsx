import React, { useCallback, useEffect, useState } from 'react';
import Navbar from '../Layout/Navbar';
import { useAuth } from '../../contexts/AuthContext';
import { getBackendToken, supportApi } from '../../services/api';
import { useToast } from './ToastContainer';
import './SupportReport.css';
import { useNavigate } from 'react-router-dom';

const STATUS_LABELS = {
  received: 'Received',
  in_review: 'In Review',
  resolved: 'Resolved',
  closed: 'Closed',
};

const MySupportReports = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getBackendToken(currentUser);
      const data = await supportApi.getMyReports(token);
      setReports(data);
    } catch (error) {
      toast.error(error.message || 'Could not load your support reports.');
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => { loadReports(); }, [loadReports]);

  return (
    <div className="support-report-page">
      <Navbar />
      <main className="support-report-main">
        <section className="support-report-card support-my-reports">
          <p className="support-report-eyebrow">SynCorrazon support</p>
          <h1>Your reported issues</h1>
          <p className="support-report-copy">Check the latest status of reports submitted from your account. Updates appear here when our team reviews them.</p>
          <button type="button" className="support-primary-button" onClick={() => navigate('/report-issue')}>Send new report</button>
          <div className="support-my-reports-toolbar"><span>{reports.length} report{reports.length === 1 ? '' : 's'}</span><button type="button" className="support-secondary-button" onClick={loadReports} disabled={loading}>Refresh</button></div>
          {loading ? <p className="support-report-empty">Loading your reports…</p> : reports.length === 0 ? <p className="support-report-empty">You have not submitted any issue reports yet.</p> : (
            <div className="support-my-report-list">
              {reports.map((report) => (
                <article className="support-my-report" key={report.reference}>
                  <div className="support-my-report-heading"><strong>{report.reference}</strong><span className={`support-my-status support-my-status--${report.status}`}>{STATUS_LABELS[report.status] || report.status}</span></div>
                  <p>{report.category}</p>
                  <small>Submitted {new Date(report.createdAt).toLocaleString()}</small>
                  {report.updatedAt && <small>Last updated {new Date(report.updatedAt).toLocaleString()}</small>}
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default MySupportReports;