import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  Upload,
  Calendar,
  FileText,
  Download,
  ClipboardList,
  AlertCircle,
} from 'lucide-react';
import {
  apiRequest,
  formatDate,
  formatDateTime,
  formatFileSize,
  getDownloadUrl,
} from '../../api/client';
import { useToast } from '../../components/Toast';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';

export default function StudentAssignments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [subjects, setSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState(searchParams.get('subject_id') || '');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState(null);
  const [file, setFile] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadSubjects = useCallback(async () => {
    try {
      const res = await apiRequest('/api/subjects');
      setSubjects(res.subjects || []);
    } catch {
      // handled silently
    }
  }, []);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (subjectFilter) params.set('subject_id', subjectFilter);
      if (search.trim()) params.set('search', search.trim());
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest(`/api/assignments${query}`);
      setAssignments(res.assignments || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [subjectFilter, search, toast]);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  useEffect(() => {
    const t = setTimeout(loadAssignments, 180);
    return () => clearTimeout(t);
  }, [loadAssignments]);

  const handleSubjectChange = (val) => {
    setSubjectFilter(val);
    if (val) setSearchParams({ subject_id: val });
    else setSearchParams({});
  };

  const filtered = assignments.filter((a) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'not_submitted') return !a.submission_id && !a.is_overdue;
    if (statusFilter === 'overdue') return !a.submission_id && a.is_overdue;
    return a.submission_status === statusFilter;
  });

  const openSubmitModal = (assignment) => {
    setSelected(assignment);
    setFile(null);
    setUploadError('');
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    setUploadError('');

    if (!file) {
      setUploadError('Please select a file before submitting.');
      return;
    }

    const formData = new FormData();
    formData.append('assignment_id', String(selected.assignment_id));
    formData.append('file', file);

    setUploading(true);
    try {
      await apiRequest('/api/submissions', {
        method: 'POST',
        body: formData,
      });
      toast.success('Assignment submitted successfully!');
      setSelected(null);
      setFile(null);
      loadAssignments();
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Assignments</h1>
        <p className="text-sm text-slate-500 mt-1">
          View tasks for your enrolled subjects, upload completed work, and track review status
        </p>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search by assignment title or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input md:w-52"
          value={subjectFilter}
          onChange={(e) => handleSubjectChange(e.target.value)}
        >
          <option value="">All Enrolled Subjects</option>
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
          <option value="all">All Statuses</option>
          <option value="not_submitted">Not Submitted</option>
          <option value="Pending">Pending Review</option>
          <option value="Accepted">Accepted</option>
          <option value="Declined">Declined</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6 h-32 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assignments found"
          description="Try changing your filters or check back once your administrator posts new assignments."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((a) => {
            const displayStatus = a.submission_status
              ? a.submission_status
              : a.is_overdue
                ? 'Overdue'
                : 'Not Submitted';

            return (
              <div key={a.assignment_id} className="card p-5 sm:p-6">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-100">
                        {a.subject_code}
                      </span>
                      <span className="text-xs text-slate-500">{a.subject_name}</span>
                      <StatusBadge status={displayStatus} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">{a.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{a.description}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        Due: <strong className={a.is_overdue && !a.submission_id ? 'text-rose-600' : 'text-slate-700'}>{formatDate(a.due_date)}</strong>
                      </span>
                      {a.submitted_at && (
                        <span>Submitted: {formatDateTime(a.submitted_at)}</span>
                      )}
                    </div>

                    {a.remarks && (
                      <div className="mt-3 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm">
                        <span className="font-semibold text-slate-700">Admin Remarks: </span>
                        <span className="text-slate-600">{a.remarks}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2 shrink-0">
                    {a.submission_id ? (
                      <a
                        href={getDownloadUrl(a.submission_id)}
                        className="btn-secondary"
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Download className="w-4 h-4" />
                        <span className="max-w-[160px] truncate">{a.file_name}</span>
                      </a>
                    ) : a.can_submit ? (
                      <button
                        type="button"
                        onClick={() => openSubmitModal(a)}
                        className="btn-primary"
                      >
                        <Upload className="w-4 h-4" />
                        Submit Work
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Deadline passed
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Submission Upload Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Submit Assignment"
        subtitle={selected ? `${selected.subject_code} — ${selected.title}` : ''}
      >
        <form onSubmit={handleUpload} className="space-y-4">
          {uploadError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {uploadError}
            </div>
          )}

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
            <p>
              <strong>Due Date:</strong> {formatDate(selected?.due_date)}
            </p>
            <p>
              <strong>Note:</strong> Only one submission is allowed per assignment. Submission time is recorded automatically.
            </p>
          </div>

          <div>
            <label className="label">
              Upload File <span className="text-rose-500">*</span>
            </label>
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl p-6 cursor-pointer transition-colors bg-slate-50/50">
              <FileText className="w-8 h-8 text-indigo-500 mb-2" />
              {file ? (
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{formatFileSize(file.size)}</p>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-700">Click to choose a file</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PDF, DOC, DOCX, PPT, XLSX, TXT, ZIP, PNG, JPG (max 10 MB)
                  </p>
                </div>
              )}
              <input
                type="file"
                className="sr-only"
                accept=".pdf,.doc,.docx,.txt,.zip,.png,.jpg,.jpeg,.ppt,.pptx,.xlsx,.csv"
                onChange={(e) => {
                  setFile(e.target.files?.[0] || null);
                  setUploadError('');
                }}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setSelected(null)}
              disabled={uploading}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={uploading}>
              <Upload className="w-4 h-4" />
              {uploading ? 'Uploading...' : 'Submit Assignment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
