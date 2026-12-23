import { useEffect, useState, useCallback } from 'react';
import {
  Search,
  Download,
  FileCheck2,
  CheckCircle2,
  XCircle,
  MessageSquare,
} from 'lucide-react';
import {
  apiRequest,
  formatDateTime,
  formatFileSize,
  getDownloadUrl,
} from '../../api/client';
import { useToast } from '../../components/Toast';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

export default function AdminSubmissions() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewStatus, setReviewStatus] = useState('Accepted');
  const [remarks, setRemarks] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadSubjects = useCallback(async () => {
    try {
      const res = await apiRequest('/api/subjects');
      setSubjects(res.subjects || []);
    } catch {
      // ignore
    }
  }, []);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (subjectFilter) params.set('subject_id', subjectFilter);
      if (search.trim()) params.set('search', search.trim());
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest(`/api/submissions${q}`);
      setSubmissions(res.submissions || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, subjectFilter, search, toast]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    const t = setTimeout(loadSubmissions, 180);
    return () => clearTimeout(t);
  }, [loadSubmissions]);

  const openReview = (sub, defaultStatus) => {
    setReviewTarget(sub);
    setReviewStatus(defaultStatus || (sub.status === 'Declined' ? 'Declined' : 'Accepted'));
    setRemarks(sub.remarks || '');
    setReviewError('');
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setReviewError('');

    if (reviewStatus === 'Declined' && !remarks.trim()) {
      setReviewError('Remarks are mandatory when declining a submission.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest(`/api/submissions/${reviewTarget.submission_id}/review`, {
        method: 'PUT',
        body: { status: reviewStatus, remarks: remarks.trim() },
      });
      toast.success(`Submission marked as ${reviewStatus}.`);
      setReviewTarget(null);
      loadSubmissions();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Submission Review</h1>
        <p className="text-sm text-slate-500 mt-1">
          Inspect uploaded student assignments, download files, accept or decline with remarks
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search student name, roll number, or assignment..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input md:w-56"
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s.subject_id} value={s.subject_id}>
              {s.subject_code} — {s.subject_name}
            </option>
          ))}
        </select>
        <select
          className="input md:w-44"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Accepted">Accepted</option>
          <option value="Declined">Declined</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-24 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={FileCheck2}
          title="No submissions found"
          description="Student uploads matching your current filters will appear here."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Assignment</th>
                  <th className="px-4 py-3.5">Submitted File</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <tr key={sub.submission_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{sub.student_name}</div>
                      <div className="text-xs text-slate-500">
                        Roll: {sub.student_roll || '—'}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-900">{sub.assignment_title}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {sub.subject_code} • {sub.subject_name}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <a
                        href={getDownloadUrl(sub.submission_id)}
                        className="inline-flex items-center gap-1.5 text-indigo-600 hover:text-indigo-700 font-medium text-xs"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span className="max-w-[180px] truncate">{sub.file_name}</span>
                      </a>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatFileSize(sub.file_size)} • {formatDateTime(sub.submitted_at)}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={sub.status} />
                      {sub.remarks && (
                        <div className="text-xs text-slate-500 mt-1 max-w-[200px] truncate" title={sub.remarks}>
                          {sub.remarks}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openReview(sub, 'Accepted')}
                          className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                          title="Accept submission"
                          aria-label="Accept submission"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openReview(sub, 'Declined')}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors"
                          title="Decline submission"
                          aria-label="Decline submission"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openReview(sub)}
                          className="btn-secondary py-1.5 px-2.5 text-xs"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          Review
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review Submission"
        subtitle={
          reviewTarget
            ? `${reviewTarget.student_name} (${reviewTarget.student_roll || '—'}) • ${reviewTarget.assignment_title}`
            : ''
        }
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          {reviewError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {reviewError}
            </div>
          )}

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">Uploaded File</p>
              <p className="text-sm font-medium text-slate-900 truncate">{reviewTarget?.file_name}</p>
            </div>
            {reviewTarget && (
              <a
                href={getDownloadUrl(reviewTarget.submission_id)}
                className="btn-secondary py-1.5 px-3 text-xs shrink-0"
                target="_blank"
                rel="noreferrer"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
          </div>

          <div>
            <label className="label">Decision</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setReviewStatus('Accepted');
                  setReviewError('');
                }}
                className={`py-2.5 px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                  reviewStatus === 'Accepted'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                Accept
              </button>
              <button
                type="button"
                onClick={() => {
                  setReviewStatus('Declined');
                  setReviewError('');
                }}
                className={`py-2.5 px-3 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition-colors ${
                  reviewStatus === 'Declined'
                    ? 'bg-rose-50 border-rose-300 text-rose-700'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <XCircle className="w-4 h-4" />
                Decline
              </button>
            </div>
          </div>

          <div>
            <label className="label">
              Admin Remarks{' '}
              {reviewStatus === 'Declined' ? (
                <span className="text-rose-500">* (Required when declining)</span>
              ) : (
                <span className="text-slate-400">(Optional)</span>
              )}
            </label>
            <textarea
              className="input min-h-[100px]"
              placeholder={
                reviewStatus === 'Declined'
                  ? 'Explain why the submission is declined and what needs revision...'
                  : 'Add optional feedback or appreciation...'
              }
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setReviewTarget(null)}>
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={reviewStatus === 'Declined' ? 'btn-danger' : 'btn-primary'}
            >
              {saving ? 'Saving...' : `Save as ${reviewStatus}`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
