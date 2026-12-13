import { formatDurationHoursId } from '@/lib/complaintHelpers';

export default function PublicSummaryCards({ summary, isLoading }) {
  if (isLoading && !summary) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="bg-white rounded-xl border border-gray-200 p-5 animate-pulse space-y-2.5"
          >
            <div className="h-3 w-28 bg-gray-200 rounded" />
            <div className="h-8 w-24 bg-gray-200 rounded" />
            <div className="h-3 w-36 bg-gray-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const totalComplaints = summary?.totalComplaints ?? 0;
  const resolvedPercent = summary?.resolvedPercent ?? 0;
  const avgDurationText = formatDurationHoursId(summary?.avgResolutionHours ?? 0);
  const skpdCount = summary?.slaCompliance?.length ?? 0;

  const cards = [
    {
      label: 'Total Aduan Publik',
      value: totalComplaints.toLocaleString('id-ID'),
      sub: 'Aduan terdisposisi hingga selesai',
      accent: 'text-emerald-700',
    },
    {
      label: 'Persentase Selesai',
      value: `${resolvedPercent}%`,
      sub: 'Rasio aduan yang telah dituntaskan',
      accent: 'text-blue-700',
    },
    {
      label: 'Rata-rata Penanganan',
      value: avgDurationText,
      sub: 'Dari laporan masuk hingga selesai',
      accent: 'text-amber-700',
    },
    {
      label: 'Jumlah SKPD',
      value: skpdCount.toLocaleString('id-ID'),
      sub: 'Dinas pelaksana yang dipantau',
      accent: 'text-purple-700',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 space-y-1"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            {card.label}
          </p>
          <p className={`text-2xl sm:text-3xl font-extrabold ${card.accent}`}>{card.value}</p>
          <p className="text-[11px] text-gray-500">{card.sub}</p>
        </div>
      ))}
    </div>
  );
}
