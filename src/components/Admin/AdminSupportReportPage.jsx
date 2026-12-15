import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getBackendToken, supportApi } from '../../services/api';
import { useToast } from '../common/ToastContainer';
import AdminToolbar from './AdminToolbar';

const STATUSES = [
  { value: 'received', label: 'Received' },
  { value: 'in_review', label: 'In Review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const formatDate = (value) => value ? new Date(value).toLocaleString() : '—';

const AdminSupportReportPage = () => {
  const { reference } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const toast = useToast();
  const [report, setReport] = useState(null);
  const [status, setStatus] = useState('received');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getBackendToken(currentUser);
      const data = await supportApi.getAdminReport(reference, token);
      setReport(data);
      setStatus(data.status || 'received');
    } catch (error) {
      toast.error(error.message || 'Could not open report.');
    } finally {
      setLoading(false);
    }
  }, [currentUser, reference, toast]);

  useEffect(() => { loadReport(); }, [loadReport]);

  const saveStatus = async (nextStatus = status) => {
    if (!report) return;
    setSaving(true);
    try {
      const token = await getBackendToken(currentUser);
      const updated = await supportApi.updateAdminReport(reference, { status: nextStatus }, token);
      setReport((current) => ({ ...current, ...updated }));
      setStatus(nextStatus);
      toast.success(nextStatus === 'resolved' ? 'Report marked as resolved.' : 'Report status updated.');
    } catch (error) {
      toast.error(error.message || 'Could not update status.');
    } finally {
      setSaving(false);
    }
  };

  const addNote = async (event) => {
    event.preventDefault();
    if (!report || !note.trim()) return;
    setSaving(true);
    try {
      const token = await getBackendToken(currentUser);
      const updated = await supportApi.addAdminNote(reference, note.trim(), token);
      setReport((current) => ({ ...current, notes: updated.notes || current.notes }));
      setNote('');
      toast.success('Internal note added.');
    } catch (error) {
      toast.error(error.message || 'Could not add internal note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="admin-panel support-report-page">
      <header className="admin-header admin-report-header">
        <div><p className="admin-eyebrow">SYN CORRAZON · CONTROL CENTRE</p><h1>Support report</h1></div>
        <AdminToolbar />
      </header>
      <section className="admin-section support-admin">
        <div className="support-admin-heading">
          <div><p className="admin-hint">ADMIN · SUPPORT REPORT</p><h2>Report details</h2><p>Reference: {reference}</p></div>
          <button type="button" className="admin-btn-sm admin-btn-toggle" onClick={() => navigate('/admin3962')}>Back to reports</button>
        </div>
        {loading ? <p className="admin-empty">Loading report…</p> : !report ? <p className="admin-empty">This report could not be found.</p> : (
          <div className="support-admin-detail support-admin-detail-page">
            <div className="support-admin-detail-heading">
              <div><p className="admin-hint">REPORT {report.reference}</p><h3>{report.category} report</h3></div>
              <span className={`support-status support-status--${report.status}`}>{STATUSES.find((item) => item.value === report.status)?.label || report.status}</span>
            </div>
            <p className="support-admin-meta">User: {report.userId} · Submitted: {formatDate(report.createdAt)}</p>
            {report.pagePath && <p className="support-admin-meta">Page: {report.pagePath}{report.roomCode ? ` · Room: ${report.roomCode}` : ''}</p>}
            <div className="support-admin-description">{report.description}</div>
            <div className="support-admin-status-editor">
              <label htmlFor="support-report-status">Report status</label>
              <select id="support-report-status" className="admin-input" value={status} onChange={(event) => setStatus(event.target.value)}>{STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
              <button type="button" className="admin-btn-primary" disabled={saving || status === report.status} onClick={() => saveStatus()}>{saving ? 'Saving…' : 'Update status'}</button>
              {report.status !== 'resolved' && <button type="button" className="admin-btn-sm admin-btn-approve" disabled={saving} onClick={() => saveStatus('resolved')}>Mark resolved</button>}
            </div>
            <div className="support-admin-notes">
              <h4>Internal notes <span>Admin-only</span></h4>
              {(report.notes || []).length === 0 ? <p className="admin-hint">No internal notes yet.</p> : (report.notes || []).map((item, index) => <article className="support-admin-note" key={item.id || index}><p>{item.note}</p><small>{item.adminEmail || item.adminUid} · {formatDate(item.createdAt)}</small></article>)}
              <form onSubmit={addNote}><textarea className="admin-input" rows={3} maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a private note for other admins…" /><button className="admin-btn-primary" disabled={saving || !note.trim()} type="submit">{saving ? 'Saving…' : 'Add internal note'}</button></form>
            </div>
          </div>
        )}
      </section>
    </main>
  );
};

export default AdminSupportReportPage;
