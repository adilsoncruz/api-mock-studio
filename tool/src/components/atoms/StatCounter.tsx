import React from 'react';

interface StatCounterProps {
  label: string;
  value: React.ReactNode;
}

export const StatCounter: React.FC<StatCounterProps> = ({ label, value }) => {
  return (
    <div className="font-mono tabular-nums text-xs">
      <span className="text-slate-500">{label}:</span>{' '}
      <span className="text-slate-100 font-semibold">{value}</span>
    </div>
  );
};
