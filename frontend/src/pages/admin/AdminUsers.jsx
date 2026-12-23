import { useEffect, useState, useCallback } from 'react';
import { Search, Users, BookOpen, Trash2 } from 'lucide-react';
import { apiRequest, formatDate } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/Toast';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/EmptyState';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [mapStudent, setMapStudent] = useState(null);
  const [mapSubjects, setMapSubjects] = useState([]);
  const [mapLoading, setMapLoading] = useState(false);
  const [mapSaving, setMapSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (search.trim()) params.set('search', search.trim());
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest(`/api/users${q}`);
      setUsers(res.users || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search, toast]);

  useEffect(() => {
    const t = setTimeout(loadUsers, 180);
    return () => clearTimeout(t);
  }, [loadUsers]);

  const openMapModal = async (st) => {
    setMapStudent(st);
    setMapLoading(true);
    try {
      const res = await apiRequest(`/api/users/${st.user_id}/subjects`);
      setMapSubjects(res.subjects || []);
    } catch (err) {
      toast.error(err.message);
      setMapStudent(null);
    } finally {
      setMapLoading(false);
    }
  };

  const toggleSubject = (subjectId) => {
    setMapSubjects((prev) =>
      prev.map((s) => (s.subject_id === subjectId ? { ...s, enrolled: s.enrolled ? 0 : 1 } : s))
    );
  };

  const saveStudentSubjects = async () => {
    if (!mapStudent) return;
    setMapSaving(true);
    try {
      const subject_ids = mapSubjects.filter((s) => s.enrolled).map((s) => s.subject_id);
      await apiRequest(`/api/users/${mapStudent.user_id}/subjects`, {
        method: 'PUT',
        body: { subject_ids },
      });
      toast.success('Student subjects updated.');
      setMapStudent(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setMapSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/users/${deleteTarget.user_id}`, { method: 'DELETE' });
      toast.success('User deleted successfully.');
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">User Management</h1>
        <p className="text-sm text-slate-500 mt-1">
          View registered students and administrators, and manage subject enrollments
        </p>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search by name, email, or roll number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input sm:w-44"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All Roles</option>
          <option value="student">Students</option>
          <option value="admin">Admins</option>
        </select>
      </div>

      {loading ? (
        <div className="card h-64 animate-pulse bg-slate-100" />
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          description="Try clearing your search or role filter."
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-4 py-3.5">Role</th>
                  <th className="px-4 py-3.5">Roll No.</th>
                  <th className="px-4 py-3.5 text-center">Subjects</th>
                  <th className="px-4 py-3.5">Joined</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.user_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{u.full_name}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge
                        status={u.role}
                        label={u.role === 'admin' ? 'Admin' : 'Student'}
                      />
                    </td>
                    <td className="px-4 py-4 text-slate-700">{u.roll_number || '—'}</td>
                    <td className="px-4 py-4 text-center text-slate-700">
                      {u.role === 'student' ? u.subject_count : '—'}
                    </td>
                    <td className="px-4 py-4 text-slate-500 whitespace-nowrap">
                      {formatDate(u.created_at)}
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {u.role === 'student' && (
                          <button
                            type="button"
                            onClick={() => openMapModal(u)}
                            className="btn-secondary py-1.5 px-2.5 text-xs"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Subjects
                          </button>
                        )}
                        {u.user_id !== currentUser?.user_id && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            aria-label="Delete user"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manage Student Subjects Modal */}
      <Modal
        open={Boolean(mapStudent)}
        onClose={() => setMapStudent(null)}
        title="Assign Subjects to Student"
        subtitle={
          mapStudent ? `${mapStudent.full_name} (Roll: ${mapStudent.roll_number || '—'})` : ''
        }
      >
        {mapLoading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading subjects...</div>
        ) : mapSubjects.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">No subjects available.</div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
              {mapSubjects.map((s) => (
                <label
                  key={s.subject_id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(s.enrolled)}
                    onChange={() => toggleSubject(s.subject_id)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div>
                    <div className="text-sm font-medium text-slate-900">{s.subject_name}</div>
                    <div className="text-xs text-slate-500">{s.subject_code}</div>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setMapStudent(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={saveStudentSubjects}
                disabled={mapSaving}
              >
                {mapSaving ? 'Saving...' : 'Save Subjects'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={deleting}
        title="Delete User"
        message={`Are you sure you want to remove "${deleteTarget?.full_name}"? This action cannot be undone.`}
      />
    </div>
  );
}
