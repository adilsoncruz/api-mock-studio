import React from 'react';

interface MethodLabelProps {
  method: string;
  className?: string;
}

export const MethodLabel: React.FC<MethodLabelProps> = ({ method, className = '' }) => {
  return (
    <span className={`font-mono font-bold text-blue-400 ${className}`}>
      {method.toUpperCase()}
    </span>
  );
};
