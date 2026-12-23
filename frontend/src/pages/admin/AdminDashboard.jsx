import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardList,
  Users,
  FileCheck2,
  Plus,
  Trash2,
  Megaphone,
  BarChart3,
} from 'lucide-react';
import { apiRequest, formatDateTime } from '../../api/client';
import { useToast } from '../../components/Toast';
import StatusBadge from '../../components/StatusBadge';

export default function AdminDashboard() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteTag, setNoteTag] = useState('INFO');
  const [posting, setPosting] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/api/dashboard/admin');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleAddAnnouncement = async (e) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    setPosting(true);
    try {
      await apiRequest('/api/dashboard/announcements', {
        method: 'POST',
        body: { title: noteTitle.trim(), tag: noteTag },
      });
      setNoteTitle('');
      toast.success('Announcement added.');
      loadDashboard();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    try {
      await apiRequest(`/api/dashboard/announcements/${id}`, { method: 'DELETE' });
      toast.success('Announcement removed.');
      loadDashboard();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-slate-200 rounded-lg animate-pulse" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card p-5 h-24 animate-pulse bg-slate-100" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="card p-6 text-rose-700 bg-rose-50 border-rose-200">{error}</div>;
  }

  const s = data?.stats || {};
  const totalSubs = s.totalSubmissions || 0;
  const pct = (n) => (totalSubs > 0 ? Math.round((n / totalSubs) * 100) : 0);

  const cards = [
    { label: 'Total Subjects', value: s.totalSubjects ?? 0, icon: BookOpen, tone: 'bg-indigo-50 text-indigo-600' },
    { label: 'Total Assignments', value: s.totalAssignments ?? 0, icon: ClipboardList, tone: 'bg-sky-50 text-sky-600' },
    { label: 'Total Students', value: s.totalStudents ?? 0, icon: Users, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Pending Reviews', value: s.pendingReviews ?? 0, icon: FileCheck2, tone: 'bg-amber-50 text-amber-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Admin Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Overview of subjects, assignments, student enrollments, and submissions
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/admin/subjects" className="btn-secondary">
            Manage Subjects
          </Link>
          <Link to="/admin/submissions" className="btn-primary">
            Review Submissions
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
            </div>
            <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${tone}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Submission Report Bars + Recent Submissions */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-semibold text-slate-900">Submission Status Report</h2>
              </div>
              <span className="text-xs text-slate-500">{totalSubs} total submissions</span>
            </div>

            <div className="space-y-4">
              {[
                { label: 'Accepted', value: s.acceptedSubmissions || 0, bar: 'bg-emerald-500' },
                { label: 'Pending Review', value: s.pendingReviews || 0, bar: 'bg-amber-500' },
                { label: 'Declined', value: s.declinedSubmissions || 0, bar: 'bg-rose-500' },
              ].map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium">
                    <span className="text-slate-700">{row.label}</span>
                    <span className="text-slate-500">
                      {row.value} ({pct(row.value)}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${row.bar}`}
                      style={{ width: `${pct(row.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Subject Activity Report</h2>
              <span className="text-xs text-slate-500">
                Latest: {s.latestSubject ? s.latestSubject.subject_name : '—'}
              </span>
            </div>

            {data?.subjectReport?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="pb-3 pr-4">Subject</th>
                      <th className="pb-3 px-3 text-center">Students</th>
                      <th className="pb-3 px-3 text-center">Assignments</th>
                      <th className="pb-3 px-3 text-center">Submissions</th>
                      <th className="pb-3 pl-3 text-center">Pending</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.subjectReport.map((sub) => (
                      <tr key={sub.subject_id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">{sub.subject_name}</div>
                          <div className="text-xs text-slate-500">{sub.subject_code}</div>
                        </td>
                        <td className="py-3 px-3 text-center text-slate-700">{sub.student_count}</td>
                        <td className="py-3 px-3 text-center text-slate-700">{sub.assignment_count}</td>
                        <td className="py-3 px-3 text-center text-slate-700">{sub.submission_count}</td>
                        <td className="py-3 pl-3 text-center">
                          {sub.pending_count > 0 ? (
                            <StatusBadge status="Pending" label={String(sub.pending_count)} />
                          ) : (
                            <span className="text-slate-400">0</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500 py-6 text-center">No subjects created yet.</p>
            )}
          </div>
        </div>

        {/* Right column: Announcements & Recent */}
        <div className="space-y-6">
          <div className="card p-6">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Tasks & Announcements</h2>
            </div>

            <form onSubmit={handleAddAnnouncement} className="space-y-2.5 mb-4 pb-4 border-b border-slate-100">
              <input
                type="text"
                className="input"
                placeholder="Post a notice or reminder..."
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
              />
              <div className="flex gap-2">
                <select
                  className="input flex-1"
                  value={noteTag}
                  onChange={(e) => setNoteTag(e.target.value)}
                >
                  <option value="INFO">INFO</option>
                  <option value="URGENT">URGENT</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="NOTICE">NOTICE</option>
                </select>
                <button type="submit" disabled={posting || !noteTitle.trim()} className="btn-primary">
                  <Plus className="w-4 h-4" />
                  Post
                </button>
              </div>
            </form>

            {data?.announcements?.length ? (
              <ul className="space-y-3">
                {data.announcements.map((item) => (
                  <li key={item.announcement_id} className="flex items-start justify-between gap-2 text-sm">
                    <div className="flex items-start gap-2 min-w-0">
                      <StatusBadge status={item.tag} />
                      <span className="text-slate-700 leading-snug">{item.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(item.announcement_id)}
                      className="text-slate-400 hover:text-rose-600 p-1 shrink-0"
                      aria-label="Delete announcement"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">No announcements yet.</p>
            )}
          </div>

          <div className="card p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Submissions</h2>
              <Link to="/admin/submissions" className="text-xs font-semibold text-indigo-600 hover:text-indigo-700">
                View all
              </Link>
            </div>

            {data?.recentSubmissions?.length ? (
              <div className="space-y-3">
                {data.recentSubmissions.map((sub) => (
                  <div key={sub.submission_id} className="flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{sub.student_name}</div>
                      <div className="text-xs text-slate-500 truncate">
                        {sub.subject_code} • {sub.assignment_title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDateTime(sub.submitted_at)}
                      </div>
                    </div>
                    <StatusBadge status={sub.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 text-center py-4">No submissions yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
