import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, Calendar, ClipboardList } from 'lucide-react';
import { apiRequest, formatDate } from '../../api/client';
import { useToast } from '../../components/Toast';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';

function getTomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function AdminAssignments() {
  const toast = useToast();
  const [subjects, setSubjects] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ subject_id: '', title: '', description: '', due_date: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSubjects = useCallback(async () => {
    try {
      const res = await apiRequest('/api/subjects');
      setSubjects(res.subjects || []);
    } catch {
      // ignore
    }
  }, []);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (subjectFilter) params.set('subject_id', subjectFilter);
      if (search.trim()) params.set('search', search.trim());
      const q = params.toString() ? `?${params.toString()}` : '';
      const res = await apiRequest(`/api/assignments${q}`);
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

  const openAdd = () => {
    setEditing(null);
    setForm({
      subject_id: subjects[0]?.subject_id ? String(subjects[0].subject_id) : '',
      title: '',
      description: '',
      due_date: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (a) => {
    setEditing(a);
    setForm({
      subject_id: String(a.subject_id),
      title: a.title,
      description: a.description,
      due_date: a.due_date,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.subject_id) {
      setFormError('Please select a subject.');
      return;
    }
    if (!form.title.trim()) {
      setFormError('Assignment title is mandatory.');
      return;
    }
    if (!form.description.trim()) {
      setFormError('Assignment description is mandatory.');
      return;
    }
    if (!form.due_date) {
      setFormError('Due date is mandatory.');
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    if ((!editing || form.due_date !== editing.due_date) && form.due_date <= today) {
      setFormError('Due date must be a future date.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await apiRequest(`/api/assignments/${editing.assignment_id}`, {
          method: 'PUT',
          body: form,
        });
        toast.success('Assignment updated successfully.');
      } else {
        await apiRequest('/api/assignments', {
          method: 'POST',
          body: form,
        });
        toast.success('Assignment created successfully.');
      }
      setModalOpen(false);
      loadAssignments();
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
      await apiRequest(`/api/assignments/${deleteTarget.assignment_id}`, { method: 'DELETE' });
      toast.success('Assignment deleted successfully.');
      setDeleteTarget(null);
      loadAssignments();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Assignment Management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Create, edit, and delete assignments for enrolled students
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          disabled={subjects.length === 0}
          className="btn-primary self-start"
          title={subjects.length === 0 ? 'Add a subject first' : undefined}
        >
          <Plus className="w-4 h-4" />
          Add Assignment
        </button>
      </div>

      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input pl-10"
            placeholder="Search assignments..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input sm:w-64"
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
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-24 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assignments found"
          description={
            subjects.length === 0
              ? 'Please add at least one subject before creating assignments.'
              : 'Create a new assignment to assign work to students.'
          }
          action={
            subjects.length > 0 && (
              <button type="button" onClick={openAdd} className="btn-primary">
                <Plus className="w-4 h-4" />
                Add Assignment
              </button>
            )
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="px-5 py-3.5">Assignment</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-4 py-3.5 text-center">Submissions</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a.assignment_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-4 max-w-md">
                      <div className="font-semibold text-slate-900">{a.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {a.description}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-100 px-2.5 py-0.5 rounded-full">
                        {a.subject_code}
                      </span>
                      <div className="text-xs text-slate-500 mt-1">{a.subject_name}</div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 text-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {formatDate(a.due_date)}
                      </div>
                      {a.is_overdue && (
                        <div className="mt-1">
                          <StatusBadge status="Overdue" />
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 text-center whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {a.submission_count}/{a.enrolled_count ?? 0}
                      </div>
                      {a.pending_count > 0 && (
                        <div className="text-xs text-amber-600 font-medium mt-0.5">
                          {a.pending_count} pending
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(a)}
                          className="p-2 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                          aria-label="Edit assignment"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(a)}
                          className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                          aria-label="Delete assignment"
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Assignment' : 'Create Assignment'}
        subtitle="All fields are mandatory and the due date must be in the future"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label className="label">
              Subject <span className="text-rose-500">*</span>
            </label>
            <select
              className="input"
              value={form.subject_id}
              onChange={(e) => setForm((p) => ({ ...p, subject_id: e.target.value }))}
            >
              <option value="">Select subject</option>
              {subjects.map((s) => (
                <option key={s.subject_id} value={s.subject_id}>
                  {s.subject_code} — {s.subject_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">
              Assignment Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              className="input"
              placeholder="e.g. ER Diagram & Normalization Report"
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
            />
          </div>

          <div>
            <label className="label">
              Description <span className="text-rose-500">*</span>
            </label>
            <textarea
              className="input min-h-[100px]"
              placeholder="Detailed instructions, deliverables, formatting requirements..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div>
            <label className="label">
              Due Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              className="input"
              min={editing ? undefined : getTomorrowISO()}
              value={form.due_date}
              onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Assignment' : 'Create Assignment'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        busy={deleting}
        title="Delete Assignment"
        message={`Are you sure you want to delete "${deleteTarget?.title}"? Associated student submissions will also be removed.`}
      />
    </div>
  );
}
