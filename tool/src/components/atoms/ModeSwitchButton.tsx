import React from 'react';

interface ModeSwitchButtonProps {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}

export const ModeSwitchButton: React.FC<ModeSwitchButtonProps> = ({
  active,
  onClick,
  children,
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 text-xs font-mono rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'bg-blue-600 text-white font-semibold'
          : 'text-slate-400 hover:text-slate-200'
      } ${className}`}
    >
      {children}
    </button>
  );
};
