import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardList,
  Clock,
  CheckCircle2,
  ArrowRight,
  CalendarDays,
  Megaphone,
} from 'lucide-react';
import { apiRequest, formatDate, formatDateTime } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/dashboard/student')
      .then((res) => setData(res))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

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

  const stats = data?.stats || {};
  const cards = [
    {
      label: 'Enrolled Subjects',
      value: stats.enrolledSubjects ?? 0,
      icon: BookOpen,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Assignments',
      value: stats.totalAssignments ?? 0,
      icon: ClipboardList,
      tone: 'bg-sky-50 text-sky-600',
    },
    {
      label: 'Upcoming Deadlines',
      value: stats.upcomingCount ?? 0,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Accepted Work',
      value: stats.acceptedCount ?? 0,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Hello, {user?.full_name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track your enrolled subjects, upcoming assignments, and submission statuses
          </p>
        </div>
        <Link to="/student/assignments" className="btn-primary self-start">
          View Assignments
          <ArrowRight className="w-4 h-4" />
        </Link>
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
        {/* Upcoming deadlines */}
        <div className="lg:col-span-2 card p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Upcoming Deadlines</h2>
            </div>
            <Link
              to="/student/assignments"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              See all
            </Link>
          </div>

          {data?.upcomingDeadlines?.length ? (
            <div className="divide-y divide-slate-100">
              {data.upcomingDeadlines.map((a) => (
                <div key={a.assignment_id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        {a.subject_code}
                      </span>
                      <span className="font-medium text-slate-900 text-sm truncate">{a.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {a.subject_name} • Due {formatDate(a.due_date)}
                    </p>
                  </div>
                  <StatusBadge status={a.submission_status || 'Not Submitted'} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-8 text-center">
              No upcoming assignment deadlines right now.
            </p>
          )}
        </div>

        {/* Announcements */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-4">
            <Megaphone className="w-5 h-5 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Notices & Updates</h2>
          </div>

          {data?.announcements?.length ? (
            <ul className="space-y-3">
              {data.announcements.map((item) => (
                <li key={item.announcement_id} className="flex items-start gap-2.5 text-sm">
                  <StatusBadge status={item.tag} />
                  <span className="text-slate-700 leading-snug">{item.title}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500 py-6 text-center">No notices yet.</p>
          )}
        </div>
      </div>

      {/* Recent submissions */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-slate-900">Recent Submissions</h2>
          <span className="text-xs text-slate-500">
            {stats.pendingReview ?? 0} Pending • {stats.declinedCount ?? 0} Declined
          </span>
        </div>

        {data?.recentSubmissions?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="pb-3 pr-4">Assignment</th>
                  <th className="pb-3 pr-4">File</th>
                  <th className="pb-3 pr-4">Submitted</th>
                  <th className="pb-3 pr-4">Status</th>
                  <th className="pb-3">Admin Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentSubmissions.map((sub) => (
                  <tr key={sub.submission_id}>
                    <td className="py-3 pr-4">
                      <div className="font-medium text-slate-900">{sub.assignment_title}</div>
                      <div className="text-xs text-slate-500">{sub.subject_code}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-600">{sub.file_name}</td>
                    <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">
                      {formatDateTime(sub.submitted_at)}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={sub.status} />
                    </td>
                    <td className="py-3 text-slate-600 max-w-xs">
                      {sub.remarks || <span className="text-slate-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500 py-8 text-center">
            You haven&apos;t submitted any assignments yet.
          </p>
        )}
      </div>
    </div>
  );
}
