import React from 'react';

export interface CardProps {
  title?: string;
  eyebrow?: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * Card: a hairline-bordered surface with the card radius. Depth comes from the border, not a shadow.
 */
export function Card({ title, eyebrow, children, className = '' }: CardProps) {
  return (
    <div className={`rounded-card border border-border bg-surface p-6 ${className}`}>
      {eyebrow && <p className="mb-2 text-eyebrow uppercase text-muted-foreground">{eyebrow}</p>}
      {title && <h3 className="mb-2 mt-0 text-h3 text-foreground">{title}</h3>}
      <div className="text-body text-muted-foreground">{children}</div>
    </div>
  );
}
