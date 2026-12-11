import StatusBadge from './StatusBadge';
import { formatDateTimeId } from '@/lib/complaintHelpers';

export default function StatusTimeline({ history = [] }) {
  if (!history || history.length === 0) {
    return (
      <p className="text-xs text-gray-500 italic">
        Belum ada riwayat perubahan status untuk aduan ini.
      </p>
    );
  }

  return (
    <div className="relative border-l-2 border-emerald-200 ml-3 pl-6 space-y-5">
      {history.map((item, idx) => (
        <div key={`${item.status}-${item.at}-${idx}`} className="relative">
          <span className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full bg-emerald-600 border-2 border-white shadow-sm ring-2 ring-emerald-200" />
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <StatusBadge status={item.status} />
              <span className="text-xs text-gray-500">{formatDateTimeId(item.at)}</span>
            </div>
            {item.note && (
              <p className="text-xs sm:text-sm text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-100 mt-1">
                {item.note}
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
