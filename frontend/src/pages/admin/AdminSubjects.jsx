import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, BookOpen, Pencil, Trash2, Users } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useToast } from '../../components/Toast';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import EmptyState from '../../components/EmptyState';

export default function AdminSubjects() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ subject_name: '', subject_code: '', description: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [enrollSubject, setEnrollSubject] = useState(null);
  const [enrollList, setEnrollList] = useState([]);
  const [enrollLoading, setEnrollLoading] = useState(false);
  const [enrollSaving, setEnrollSaving] = useState(false);

  const loadSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await apiRequest(`/api/subjects${q}`);
      setSubjects(res.subjects || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, toast]);

  useEffect(() => {
    const t = setTimeout(loadSubjects, 180);
    return () => clearTimeout(t);
  }, [loadSubjects]);

  const openAdd = () => {
    setEditing(null);
    setForm({ subject_name: '', subject_code: '', description: '' });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (sub) => {
    setEditing(sub);
    setForm({
      subject_name: sub.subject_name,
      subject_code: sub.subject_code,
      description: sub.description || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!form.subject_name.trim()) {
      setFormError('Subject name cannot be empty.');
      return;
    }
    if (!form.subject_code.trim()) {
      setFormError('Subject code cannot be empty.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/subjects/${editing.subject_id}`, {
          method: 'PUT',
          body: form,
        });
        toast.success('Subject updated successfully.');
      } else {
        await apiRequest('/api/subjects', {
          method: 'POST',
          body: form,
        });
        toast.success('Subject added successfully.');
      }
      setModalOpen(false);
      loadSubjects();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/subjects/${deleteTarget.subject_id}`, { method: 'DELETE' });
      toast.success('Subject deleted successfully.');
      setDeleteTarget(null);
      loadSubjects();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const openEnrollModal = async (sub) => {
    setEnrollSubject(sub);
    setEnrollLoading(true);
    try {
      const res = await apiRequest(`/api/subjects/${sub.subject_id}/students`);
      setEnrollList(res.students || []);
    } catch (err) {
      toast.error(err.message);
      setEnrollSubject(null);
    } finally {
      setEnrollLoading(false);
    }
  };

  const toggleStudent = (userId) => {
    setEnrollList((prev) =>
      prev.map((st) => (st.user_id === userId ? { ...st, enrolled: st.enrolled ? 0 : 1 } : st))
    );
  };

  const saveEnrollments = async () => {
    if (!enrollSubject) return;
    setEnrollSaving(true);
    try {
      const student_ids = enrollList.filter((s) => s.enrolled).map((s) => s.user_id);
      await apiRequest(`/api/subjects/${enrollSubject.subject_id}/students`, {
        method: 'PUT',
        body: { student_ids },
      });
      toast.success('Student enrollments updated.');
      setEnrollSubject(null);
      loadSubjects();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setEnrollSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Subject Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Add, edit, delete subjects and map enrolled students
          </p>
        </div>

        <button type="button" onClick={openAdd} className="btn-primary self-start">
          <Plus className="w-4 h-4" />
          Add Subject
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          className="input pl-10"
          placeholder="Search subjects by name or code..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card p-6 h-48 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No subjects found"
          description="Create your first academic subject to start adding assignments and enrolling students."
          action={
            <button type="button" onClick={openAdd} className="btn-primary">
              <Plus className="w-4 h-4" />
              Add Subject
            </button>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((sub) => (
            <div key={sub.subject_id} className="card p-6 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-1 rounded-full">
                  {sub.subject_code}
                </span>
                <span className="text-xs text-slate-400">
                  {sub.assignment_count ?? 0}{' '}
                  {(sub.assignment_count ?? 0) === 1 ? 'assignment' : 'assignments'}
                </span>
              </div>

              <h2 className="text-base font-semibold text-slate-900 mt-3">{sub.subject_name}</h2>
              <p className="text-sm text-slate-500 mt-1.5 flex-1 line-clamp-2">
                {sub.description || 'No description added.'}
              </p>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openEnrollModal(sub)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 py-1.5 px-2.5 rounded-lg hover:bg-indigo-50 transition-colors"
                >
                  <Users className="w-3.5 h-3.5" />
                  Students ({sub.student_count ?? 0})
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(sub)}
                    className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                    aria-label="Edit subject"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(sub)}
                    className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                    aria-label="Delete subject"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject' : 'Add Subject'}
        subtitle="Subject codes must be unique across the system"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="label">
              Subject Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              className="input"
              placeholder="e.g. Database Management Systems"
              value={form.subject_name}
              onChange={(e) => setForm((p) => ({ ...p, subject_name: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">
              Subject Code <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              className="input uppercase"
              placeholder="e.g. CS201"
              value={form.subject_code}
              onChange={(e) => setForm((p) => ({ ...p, subject_code: e.target.value }))}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[90px]"
              placeholder="Brief overview of the subject syllabus..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Subject' : 'Add Subject'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Enroll Students Modal */}
      <Modal
        open={Boolean(enrollSubject)}
        onClose={() => setEnrollSubject(null)}
        title="Manage Enrolled Students"
        subtitle={
          enrollSubject ? `${enrollSubject.subject_code} — ${enrollSubject.subject_name}` : ''
        }
      >
        {enrollLoading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading students...</div>
        ) : enrollList.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No students registered yet.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
              {enrollList.map((st) => (
                <label
                  key={st.user_id}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(st.enrolled)}
                    onChange={() => toggleStudent(st.user_id)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-slate-900">{st.full_name}</div>
                    <div className="text-xs text-slate-500">
                      Roll: {st.roll_number || '—'} • {st.email}
                    </div>
                  </div>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setEnrollSubject(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={saveEnrollments}
                disabled={enrollSaving}
              >
                {enrollSaving ? 'Saving...' : 'Save Enrollments'}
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
        title="Delete Subject"
        message={`Are you sure you want to delete "${deleteTarget?.subject_name}"? All assignments and submissions linked to this subject will also be removed.`}
      />
    </div>
  );
}
