import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getBackendToken, supportApi } from '../../services/api';
import { useToast } from '../common/ToastContainer';

const STATUSES = [
  { value: 'received', label: 'Received' },
  { value: 'in_review', label: 'In Review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const formatDate = (value) => value ? new Date(value).toLocaleString() : '—';

const SupportReportsManager = () => {
  const { currentUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [reports, setReports] = useState([]);
  const [filters, setFilters] = useState({ search: '', category: '', status: '' });
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getBackendToken(currentUser);
      const data = await supportApi.getAdminReports(token, filters);
      setReports(data || []);
    } catch (error) {
      toast.error(error.message || 'Could not load support reports.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, filters]);

  useEffect(() => { loadReports(); }, [loadReports]);

  const statusLabel = (value) => STATUSES.find((item) => item.value === value)?.label || value;
  const filteredCount = useMemo(() => reports.length, [reports]);

  return (
    <section className="admin-section support-admin">
      <div className="support-admin-heading">
        <div><h2>Support reports</h2><p>{filteredCount} report{filteredCount === 1 ? '' : 's'} found</p></div>
        <button className="admin-btn-primary" type="button" onClick={loadReports} disabled={loading}>Refresh</button>
      </div>
      <div className="support-admin-filters">
        <input className="admin-input" aria-label="Search reports" placeholder="Search reference or user UID" value={filters.search} onChange={(e) => setFilters((v) => ({ ...v, search: e.target.value }))} />
        <select className="admin-input" aria-label="Filter category" value={filters.category} onChange={(e) => setFilters((v) => ({ ...v, category: e.target.value }))}>
          <option value="">All categories</option><option value="bug">Bug</option><option value="room">Room</option><option value="account">Account</option><option value="billing">Billing</option><option value="other">Other</option>
        </select>
        <select className="admin-input" aria-label="Filter status" value={filters.status} onChange={(e) => setFilters((v) => ({ ...v, status: e.target.value }))}>
          <option value="">All statuses</option>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      {loading ? <p className="admin-empty">Loading reports…</p> : reports.length === 0 ? <p className="admin-empty">No support reports match these filters.</p> : (
        <div className="support-admin-list">
          {reports.map((report) => (
            <div className="support-admin-row" key={report.reference}>
              <span className="support-admin-row-info"><strong>{report.reference}</strong><small>{report.category} · {formatDate(report.createdAt)}</small></span>
              <span className={`support-status support-status--${report.status}`}>{statusLabel(report.status)}</span>
              <button type="button" className="support-admin-open" onClick={() => navigate(`/admin3962/support-reports/${encodeURIComponent(report.reference)}`)}>Open</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};

export default SupportReportsManager;
