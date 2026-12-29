import React from 'react';
import logo96 from '../../assets/logo-96.webp';
import logo192 from '../../assets/logo-192.webp';

interface LogoBadgeProps {
  className?: string;
  imgClassName?: string;
  textClassName?: string;
}

export const LogoBadge: React.FC<LogoBadgeProps> = ({
  className = '',
  imgClassName = 'w-7 h-7',
  textClassName = 'text-lg',
}) => {
  return (
    <div
      className={`bg-white dark:bg-[#073547] rounded-xl px-3 py-1.5 border border-black/10 dark:border-[var(--border-subtle)] shadow-sm inline-flex items-center space-x-2.5 select-none transition-shadow hover:shadow-md ${className}`}
    >
      <img
        src={logo96}
        srcSet={`${logo96} 1x, ${logo192} 2x`}
        alt="DigiHust Logo"
        width={28}
        height={28}
        decoding="async"
        className={`object-contain shrink-0 ${imgClassName}`}
      />
      <span
        className={`font-display font-extrabold tracking-tight text-[#022B3A] dark:text-white leading-none ${textClassName}`}
      >
        DigiHust
      </span>
    </div>
  );
};
