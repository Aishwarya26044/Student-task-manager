const STATUS_STYLES = {
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Declined: 'bg-rose-50 text-rose-700 border-rose-200',
  Overdue: 'bg-red-50 text-red-700 border-red-200',
  'Not Submitted': 'bg-slate-100 text-slate-600 border-slate-200',
  URGENT: 'bg-rose-50 text-rose-700 border-rose-200',
  INFO: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ADMIN: 'bg-amber-50 text-amber-700 border-amber-200',
  NOTICE: 'bg-sky-50 text-sky-700 border-sky-200',
  admin: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  student: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function StatusBadge({ status, label }) {
  const cls = STATUS_STYLES[status] || 'bg-slate-100 text-slate-600 border-slate-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap ${cls}`}
    >
      {label || status}
    </span>
  );
}
