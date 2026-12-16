'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/api';
import { formatDateTimeId } from '@/lib/complaintHelpers';
import SlaCountdown from './SlaCountdown';

const SLA_STATE_CONFIG = {
  on_track: {
    label: 'On Track',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  warning: {
    label: 'Warning',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  breached: {
    label: 'Breached',
    classes: 'bg-red-50 text-red-700 border-red-200',
  },
  completed: {
    label: 'Completed',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
};

export default function SlaPanel({ complaintId, refreshKey = 0 }) {
  const [sla, setSla] = useState(null);
  const [fetchedAtMs, setFetchedAtMs] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [notDisposed, setNotDisposed] = useState(false);

  useEffect(() => {
    if (!complaintId) return undefined;

    let active = true;
    apiFetch(`/complaints/${complaintId}/sla`)
      .then((res) => {
        if (!active) return;
        setSla(res);
        setFetchedAtMs(Date.now());
        setNotDisposed(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 404) {
          setSla(null);
          setNotDisposed(true);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [complaintId, refreshKey]);

  if (isLoading || notDisposed || !sla) {
    return null;
  }

  const stateBadge = SLA_STATE_CONFIG[sla.state] || {
    label: sla.state,
    classes: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 sm:p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
              Status SLA (72 Jam)
            </h2>
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${stateBadge.classes}`}
            >
              {stateBadge.label}
            </span>
          </div>
          <p className="text-xs text-gray-600">
            Tenggat: <span className="font-semibold text-gray-900">{formatDateTimeId(sla.dueAt)}</span>
          </p>
          {sla.completedAt && (
            <p className="text-xs text-blue-700">
              Diselesaikan pada: <span className="font-semibold">{formatDateTimeId(sla.completedAt)}</span>
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Sisa Waktu:</span>
          {sla.state === 'completed' ? (
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              Selesai
            </span>
          ) : (
            <SlaCountdown
              remainingSeconds={sla.remainingSeconds}
              dueAt={sla.dueAt}
              fetchedAtMs={fetchedAtMs}
            />
          )}
        </div>
      </div>
    </div>
  );
}
