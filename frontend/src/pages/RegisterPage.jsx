import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GraduationCap, ArrowRight } from 'lucide-react';
import { apiRequest } from '../api/client';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    role: 'student',
    full_name: '',
    email: '',
    roll_number: '',
    semester: '',
    department: '',
    designation: '',
    password: '',
    confirm_password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanName = form.full_name.trim();
    const cleanEmail = form.email.trim();
    const cleanRoll = form.roll_number.trim();

    if (!cleanName || !/^[A-Za-z\s]+$/.test(cleanName)) {
      setError('Full name must contain only alphabets and spaces.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (form.role === 'student' && !cleanRoll) {
      setError('Roll number is mandatory for students.');
      return;
    }
    if (!form.password || form.password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Password and confirm password must match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: {
          ...form,
          full_name: cleanName,
          email: cleanEmail,
          roll_number: cleanRoll,
        },
      });
      navigate('/login', {
        state: { message: 'Account created successfully. Please log in.' },
      });
    } catch (err) {
      setError(err.message || 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-xl p-8 sm:p-10">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">TaskManager</div>
            <div className="text-xs text-slate-500">Academic Portal Registration</div>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Create your account</h1>
        <p className="text-sm text-slate-500 mt-1">
          Register as a Student or Admin to get started
        </p>

        {/* Role toggle */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl mt-6">
          {['student', 'admin'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => updateField('role', r)}
              className={`py-2 text-sm font-medium rounded-lg capitalize transition-all ${
                form.role === r
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="full_name" className="label">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="full_name"
                type="text"
                className="input"
                placeholder="Alphabets and spaces only"
                value={form.full_name}
                onChange={(e) => updateField('full_name', e.target.value)}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="email" className="label">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                id="email"
                type="email"
                className="input"
                placeholder="user@imcc.edu"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="roll_number" className="label">
                Roll Number {form.role === 'student' && <span className="text-rose-500">*</span>}
              </label>
              <input
                id="roll_number"
                type="text"
                className="input"
                placeholder={form.role === 'student' ? 'e.g. 2501180' : 'Optional'}
                value={form.roll_number}
                onChange={(e) => updateField('roll_number', e.target.value)}
              />
            </div>

            {form.role === 'student' ? (
              <div>
                <label htmlFor="semester" className="label">
                  Semester
                </label>
                <input
                  id="semester"
                  type="text"
                  className="input"
                  placeholder="e.g. Semester II"
                  value={form.semester}
                  onChange={(e) => updateField('semester', e.target.value)}
                />
              </div>
            ) : (
              <div>
                <label htmlFor="designation" className="label">
                  Designation
                </label>
                <input
                  id="designation"
                  type="text"
                  className="input"
                  placeholder="e.g. Professor"
                  value={form.designation}
                  onChange={(e) => updateField('designation', e.target.value)}
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label htmlFor="department" className="label">
                Department
              </label>
              <input
                id="department"
                type="text"
                className="input"
                placeholder="e.g. MCA / Computer Applications"
                value={form.department}
                onChange={(e) => updateField('department', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="password" className="label">
                Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="password"
                type="password"
                className="input"
                placeholder="Min. 6 characters"
                value={form.password}
                onChange={(e) => updateField('password', e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="confirm_password" className="label">
                Confirm Password <span className="text-rose-500">*</span>
              </label>
              <input
                id="confirm_password"
                type="password"
                className="input"
                placeholder="Re-enter password"
                value={form.confirm_password}
                onChange={(e) => updateField('confirm_password', e.target.value)}
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
            {submitting ? 'Creating account...' : 'Create account'}
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </button>
        </form>

        <p className="text-sm text-slate-500 text-center mt-6">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
