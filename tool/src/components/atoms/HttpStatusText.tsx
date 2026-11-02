import React from 'react';

interface HttpStatusTextProps {
  status: number;
  className?: string;
}

export const HttpStatusText: React.FC<HttpStatusTextProps> = ({ status, className = '' }) => {
  const colorClass =
    status >= 500
      ? 'text-red-400 font-bold'
      : status >= 400
      ? 'text-amber-400 font-bold'
      : 'text-emerald-400 font-bold';

  return <span className={`font-mono tabular-nums ${colorClass} ${className}`}>HTTP {status}</span>;
};
