export default function SlaCompliancePanel({ slaCompliance = [], isLoading }) {
  if (isLoading && slaCompliance.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4 animate-pulse">
        <div className="h-4 w-48 bg-gray-200 rounded" />
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="space-y-2">
            <div className="h-3 w-40 bg-gray-200 rounded" />
            <div className="h-3 w-full bg-gray-100 rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
          Kepatuhan SLA per SKPD
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Persentase aduan selesai tepat waktu (&le; 72 jam) terhadap aduan selesai dan aduan melewati batas waktu.
        </p>
      </div>

      {slaCompliance.length === 0 ? (
        <p className="text-xs text-gray-500 py-4 text-center">Belum ada data untuk filter ini</p>
      ) : (
        <div className="space-y-3.5">
          {slaCompliance.map((item) => {
            const pct = item.compliancePercent;
            const isNull = pct === null || pct === undefined;

            let barColor = 'bg-gray-300';
            let textColor = 'text-gray-500';
            if (!isNull) {
              if (pct >= 80) {
                barColor = 'bg-emerald-500';
                textColor = 'text-emerald-700';
              } else if (pct >= 50) {
                barColor = 'bg-amber-500';
                textColor = 'text-amber-700';
              } else {
                barColor = 'bg-red-500';
                textColor = 'text-red-700';
              }
            }

            const widthPct = isNull ? 100 : Math.max(0, Math.min(100, pct));

            return (
              <div key={item.skpdId} className="space-y-1">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-gray-800 truncate">{item.skpdName}</span>
                  <span className={`font-bold whitespace-nowrap ${textColor}`}>
                    {isNull ? 'Belum ada data' : `${pct}%`}
                  </span>
                </div>
                <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden border border-gray-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
