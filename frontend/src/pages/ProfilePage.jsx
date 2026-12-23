import { useState, useEffect } from 'react';
import { Save, KeyRound, LogOut, UserCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import StatusBadge from '../components/StatusBadge';

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    roll_number: '',
    department: '',
    semester: '',
    designation: '',
  });
  const [pwForm, setPwForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [error, setError] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (user) {
      setForm({
        full_name: user.full_name || '',
        email: user.email || '',
        roll_number: user.roll_number || '',
        department: user.department || '',
        semester: user.semester || '',
        designation: user.designation || '',
      });
    }
  }, [user]);

  const initials = (user?.full_name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.full_name.trim() || !/^[A-Za-z\s]+$/.test(form.full_name.trim())) {
      setError('Full name must contain only alphabets and spaces.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (user?.role === 'student' && !form.roll_number.trim()) {
      setError('Roll number is mandatory for students.');
      return;
    }

    setSaving(true);
    try {
      const data = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: form,
      });
      updateUser(data.user);
      toast.success('Profile details updated successfully.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPwError('');

    if (!pwForm.current_password) {
      setPwError('Current password is required.');
      return;
    }
    if (pwForm.new_password.length < 6) {
      setPwError('New password must be at least 6 characters long.');
      return;
    }
    if (pwForm.new_password !== pwForm.confirm_password) {
      setPwError('New password and confirm password must match.');
      return;
    }

    setSavingPw(true);
    try {
      const data = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: {
          ...form,
          current_password: pwForm.current_password,
          new_password: pwForm.new_password,
          confirm_password: pwForm.confirm_password,
        },
      });
      updateUser(data.user);
      setPwForm({ current_password: '', new_password: '', confirm_password: '' });
      toast.success('Password updated successfully.');
    } catch (err) {
      setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your personal details and account security</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left summary card */}
        <div className="card p-6 flex flex-col items-center text-center h-fit">
          <div className="w-20 h-20 rounded-full bg-indigo-100 text-indigo-700 font-bold text-2xl flex items-center justify-center border-2 border-indigo-200">
            {initials}
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-4">{user?.full_name}</h2>
          <p className="text-sm text-slate-500">{user?.email}</p>
          <div className="mt-3">
            <StatusBadge status={user?.role} label={user?.role === 'admin' ? 'Administrator' : 'Student'} />
          </div>

          <div className="w-full border-t border-slate-100 mt-6 pt-5 space-y-2.5 text-sm text-left">
            {user?.roll_number && (
              <div className="flex justify-between">
                <span className="text-slate-500">Roll Number</span>
                <span className="font-medium text-slate-900">{user.roll_number}</span>
              </div>
            )}
            {user?.department && (
              <div className="flex justify-between">
                <span className="text-slate-500">Department</span>
                <span className="font-medium text-slate-900">{user.department}</span>
              </div>
            )}
            {user?.role === 'student' && user?.semester && (
              <div className="flex justify-between">
                <span className="text-slate-500">Semester</span>
                <span className="font-medium text-slate-900">{user.semester}</span>
              </div>
            )}
            {user?.role === 'admin' && user?.designation && (
              <div className="flex justify-between">
                <span className="text-slate-500">Designation</span>
                <span className="font-medium text-slate-900">{user.designation}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="btn-secondary w-full mt-6 text-rose-600 hover:bg-rose-50 hover:border-rose-200"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>

        {/* Right forms */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSaveProfile} className="card p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <UserCircle className="w-5 h-5 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Personal Information</h3>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name</label>
                <input
                  type="text"
                  className="input"
                  value={form.full_name}
                  onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Email Address</label>
                <input
                  type="email"
                  className="input"
                  value={form.email}
                  onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">
                  Roll Number {user?.role === 'student' ? '' : '(Optional)'}
                </label>
                <input
                  type="text"
                  className="input"
                  value={form.roll_number}
                  onChange={(e) => setForm((p) => ({ ...p, roll_number: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Department</label>
                <input
                  type="text"
                  className="input"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                />
              </div>
              {user?.role === 'student' ? (
                <div className="sm:col-span-2">
                  <label className="label">Semester</label>
                  <input
                    type="text"
                    className="input"
                    value={form.semester}
                    onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
                  />
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <label className="label">Designation</label>
                  <input
                    type="text"
                    className="input"
                    value={form.designation}
                    onChange={(e) => setForm((p) => ({ ...p, designation: e.target.value }))}
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save changes'}
              </button>
            </div>
          </form>

          <form onSubmit={handleSavePassword} className="card p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <KeyRound className="w-5 h-5 text-indigo-600" />
              <h3 className="font-semibold text-slate-900">Change Password</h3>
            </div>

            {pwError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
                {pwError}
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Current Password</label>
                <input
                  type="password"
                  className="input"
                  value={pwForm.current_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, current_password: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">New Password</label>
                <input
                  type="password"
                  className="input"
                  value={pwForm.new_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, new_password: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">Confirm Password</label>
                <input
                  type="password"
                  className="input"
                  value={pwForm.confirm_password}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirm_password: e.target.value }))}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button type="submit" disabled={savingPw} className="btn-primary">
                <KeyRound className="w-4 h-4" />
                {savingPw ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
