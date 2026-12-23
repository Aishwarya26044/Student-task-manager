import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, BookOpen, ArrowRight, ClipboardList } from 'lucide-react';
import { apiRequest } from '../../api/client';
import EmptyState from '../../components/EmptyState';

export default function StudentSubjects() {
  const [subjects, setSubjects] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(true);
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      apiRequest(`/api/subjects${q}`)
        .then((res) => setSubjects(res.subjects || []))
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Subjects</h1>
          <p className="text-sm text-slate-500 mt-1">
            Subjects currently assigned to your student profile
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search subjects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="card p-4 bg-rose-50 border-rose-200 text-rose-700 text-sm">{error}</div>
      )}

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6 h-44 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={search ? 'No matching subjects found' : 'No subjects enrolled yet'}
          description={
            search
              ? 'Try searching with a different subject name or code.'
              : 'Once your administrator enrolls you in subjects, they will appear here.'
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((sub) => (
            <div
              key={sub.subject_id}
              className="card p-6 flex flex-col hover:border-indigo-200 hover:shadow-md transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full">
                  {sub.subject_code}
                </span>
              </div>

              <h2 className="text-base font-semibold text-slate-900 mt-4">{sub.subject_name}</h2>
              <p className="text-sm text-slate-500 mt-1.5 flex-1 line-clamp-2">
                {sub.description || 'No description provided for this subject.'}
              </p>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
                  <ClipboardList className="w-3.5 h-3.5" />
                  {sub.submitted_count ?? 0}/{sub.assignment_count ?? 0} submitted
                </span>
                <Link
                  to={`/student/assignments?subject_id=${sub.subject_id}`}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Assignments
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
