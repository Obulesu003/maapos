import React from 'react';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
}

export function GlassCard({ children, className = '' }: GlassCardProps) {
  return (
    <div className={`glass-panel rounded-xl p-6 shadow-xl ${className}`}>
      {children}
    </div>
  );
}
