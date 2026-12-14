import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
  const [reports, setReports] = useState([]);
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState('received');
  const [note, setNote] = useState('');
  const [filters, setFilters] = useState({ search: '', category: '', status: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getBackendToken(currentUser);
      const data = await supportApi.getAdminReports(token, filters);
      setReports(data);
      // Merge list data into the open report without dropping detail-only fields (e.g. description, notes).
      setSelected((current) => {
        if (!current) return current;
        const updated = data.find((item) => item.reference === current.reference);
        return updated ? { ...current, ...updated } : current;
      });
    } catch (error) {
      toast.error(error.message || 'Could not load support reports.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, filters]);

  useEffect(() => { loadReports(); }, [loadReports]);

  const openReport = async (reference) => {
    try {
      const token = await getBackendToken(currentUser);
      const report = await supportApi.getAdminReport(reference, token);
      setSelected(report);
      setStatus(report.status);
      setNote('');
    } catch (error) {
      toast.error(error.message || 'Could not open report.');
    }
  };

  const updateStatus = async (nextStatus = status) => {
    if (!selected) return;
    setSaving(true);
    try {
      const token = await getBackendToken(currentUser);
      const updated = await supportApi.updateAdminReport(selected.reference, { status: nextStatus }, token);
      setSelected((current) => ({ ...current, ...updated, status: updated.status || nextStatus }));
      setStatus(updated.status || nextStatus);
      toast.success('Report status updated.');
      await loadReports();
    } catch (error) {
      toast.error(error.message || 'Could not update status.');
    } finally {
      setSaving(false);
    }
  };

  const addNote = async (event) => {
    event.preventDefault();
    if (!selected || !note.trim()) return;
    setSaving(true);
    try {
      const token = await getBackendToken(currentUser);
      const updated = await supportApi.addAdminNote(selected.reference, note.trim(), token);
      setSelected((current) => ({ ...current, notes: updated.notes || current.notes }));
      setNote('');
      toast.success('Internal note added.');
    } catch (error) {
      toast.error(error.message || 'Could not add internal note.');
    } finally {
      setSaving(false);
    }
  };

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
            <div className={`support-admin-row${selected?.reference === report.reference ? ' selected' : ''}`} key={report.reference}>
              <span className="support-admin-row-info"><strong>{report.reference}</strong><small>{report.category} · {formatDate(report.createdAt)}</small></span>
              <span className={`support-status support-status--${report.status}`}>{statusLabel(report.status)}</span>
              <button type="button" className="support-admin-open" onClick={() => openReport(report.reference)}>Open</button>
            </div>
          ))}
        </div>
      )}
      {selected && (
        <div className="support-admin-detail">
          <div className="support-admin-detail-heading"><div><p className="admin-hint">REPORT {selected.reference}</p><h3>{selected.category} report</h3></div><button type="button" className="admin-btn-sm admin-btn-toggle" onClick={() => setSelected(null)}>Close</button></div>
          <p className="support-admin-meta">User: {selected.userId} · Submitted: {formatDate(selected.createdAt)}</p>
          {selected.pagePath && <p className="support-admin-meta">Page: {selected.pagePath}{selected.roomCode ? ` · Room: ${selected.roomCode}` : ''}</p>}
          <div className="support-admin-description">{selected.description}</div>
          <div className="support-admin-status-editor">
            <label htmlFor="support-report-status">Report status</label>
            <select id="support-report-status" className="admin-input" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
            <button type="button" className="admin-btn-primary" disabled={saving || status === selected.status} onClick={() => updateStatus()}>{saving ? 'Saving…' : 'Update status'}</button>
            {selected.status !== 'resolved' && <button type="button" className="support-admin-resolve" disabled={saving} onClick={() => updateStatus('resolved')}>{saving ? 'Saving…' : 'Mark resolved'}</button>}
          </div>
          <div className="support-admin-notes"><h4>Internal notes <span>Only admins can see these</span></h4>
            {(selected.notes || []).length === 0 ? <p className="admin-hint">No internal notes yet.</p> : (selected.notes || []).map((item, index) => <article className="support-admin-note" key={item.id || index}><p>{item.note}</p><small>{item.adminEmail || item.adminUid} · {formatDate(item.createdAt)}</small></article>)}
            <form onSubmit={addNote}><textarea className="admin-input" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a private note for other admins…" /><button className="admin-btn-primary" disabled={saving || !note.trim()} type="submit">{saving ? 'Saving…' : 'Add internal note'}</button></form>
          </div>
        </div>
      )}
    </section>
  );
};

export default SupportReportsManager;