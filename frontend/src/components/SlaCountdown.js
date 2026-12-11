'use client';

import { useState, useEffect } from 'react';

function formatDuration(totalSeconds) {
  const abs = Math.abs(Math.floor(totalSeconds));
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const minutes = Math.floor((abs % 3600) / 60);
  const seconds = abs % 60;

  if (days > 0) {
    return `${days}h ${hours}j ${minutes}m`;
  }
  if (hours > 0) {
    return `${hours}j ${minutes}m ${seconds}d`;
  }
  return `${minutes}m ${seconds}d`;
}

export default function SlaCountdown({ remainingSeconds, dueAt }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [prevRemaining, setPrevRemaining] = useState(remainingSeconds);

  if (remainingSeconds !== prevRemaining) {
    setPrevRemaining(remainingSeconds);
    setElapsedSeconds(0);
  }

  useEffect(() => {
    if (remainingSeconds === null || remainingSeconds === undefined) return undefined;

    const startedAt = Date.now();
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);

    return () => clearInterval(timer);
  }, [remainingSeconds]);

  if (remainingSeconds === null || remainingSeconds === undefined) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">
        -
      </span>
    );
  }

  const secondsLeft = remainingSeconds - elapsedSeconds;
  const dueTitle = dueAt
    ? `Tenggat: ${new Date(dueAt).toLocaleString('id-ID')}`
    : undefined;

  if (secondsLeft < 0) {
    return (
      <span
        title={dueTitle}
        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap"
      >
        Terlambat ({formatDuration(secondsLeft)})
      </span>
    );
  }

  const isWarning = secondsLeft <= 24 * 3600;
  const colorClasses = isWarning
    ? 'bg-amber-50 text-amber-800 border-amber-200'
    : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <span
      title={dueTitle}
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${colorClasses}`}
    >
      {formatDuration(secondsLeft)}
    </span>
  );
}
