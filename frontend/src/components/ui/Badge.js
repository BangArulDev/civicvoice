const TONE_CLASSES = {
  neutral: 'bg-gray-100 text-gray-800 border-gray-300',
  blue: 'bg-blue-100 text-blue-900 border-blue-300',
  amber: 'bg-amber-100 text-amber-900 border-amber-300',
  red: 'bg-red-100 text-red-900 border-red-300',
  purple: 'bg-purple-100 text-purple-900 border-purple-300',
  indigo: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  sky: 'bg-sky-100 text-sky-900 border-sky-300',
  emerald: 'bg-emerald-100 text-emerald-900 border-emerald-300',
};

const COMPLAINT_STATUS_CONFIG = {
  baru: { label: 'Baru', tone: 'blue' },
  diverifikasi: { label: 'Diverifikasi', tone: 'amber' },
  ditolak: { label: 'Ditolak', tone: 'red' },
  didisposisi: { label: 'Didisposisi', tone: 'purple' },
  diterima: { label: 'Diterima', tone: 'indigo' },
  diproses: { label: 'Diproses', tone: 'sky' },
  selesai: { label: 'Selesai', tone: 'emerald' },
};

export function Badge({ tone = 'neutral', className = '', children }) {
  const toneCls = TONE_CLASSES[tone] || TONE_CLASSES.neutral;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${toneCls} ${className}`.trim()}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status, className = '' }) {
  const current = COMPLAINT_STATUS_CONFIG[status] || {
    label: status || 'Tidak Diketahui',
    tone: 'neutral',
  };

  return (
    <Badge tone={current.tone} className={className}>
      {current.label}
    </Badge>
  );
}
