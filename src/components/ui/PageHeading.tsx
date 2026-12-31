import React from 'react';
import './PageHeading.css';

export interface PageHeadingProps {
  title: string;
  accent?: string;
  subtitle?: string;
  as?: 'h1' | 'h2';
  align?: 'center' | 'start';
  className?: string;
  titleClassName?: string;
  subtitleClassName?: string;
  id?: string;
}

/**
 * Splits a plain heading string into lead (light weight) and accent (bold teal).
 * One-word titles become all-accent; 2–3 word titles accent the last word;
 * 4+ word titles accent the last two words. When an explicit accent is passed,
 * it is preserved without re-splitting.
 */
export function splitHeadingTitle(
  title: string,
  explicitAccent?: string
): { lead: string; accent: string } {
  const cleanTitle = (title || '').trim();
  if (explicitAccent !== undefined) {
    return {
      lead: cleanTitle,
      accent: explicitAccent.trim(),
    };
  }

  const words = cleanTitle.split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lead: '', accent: '' };
  if (words.length === 1) return { lead: '', accent: words[0] };

  const accentWordCount = words.length >= 4 ? 2 : 1;
  return {
    lead: words.slice(0, -accentWordCount).join(' '),
    accent: words.slice(-accentWordCount).join(' '),
  };
}

export const PageHeading: React.FC<PageHeadingProps> = ({
  title,
  accent: explicitAccent,
  subtitle,
  as = 'h1',
  align = 'center',
  className = '',
  titleClassName = '',
  subtitleClassName = '',
  id,
}) => {
  const { lead, accent } = splitHeadingTitle(title, explicitAccent);
  const Tag = as;
  const sizeClass = as === 'h1' ? 'dh-page-heading__title--h1' : 'dh-page-heading__title--h2';

  return (
    <div className={`dh-page-heading dh-page-heading--${align} ${className}`.trim()}>
      <Tag id={id} className={`dh-page-heading__title ${sizeClass} ${titleClassName}`.trim()}>
        {lead && <span className="dh-page-heading__lead">{lead}</span>}
        {lead && accent ? ' ' : null}
        {accent && <span className="dh-page-heading__accent">{accent}</span>}
      </Tag>
      {subtitle && (
        <p className={`dh-page-heading__subtitle ${subtitleClassName}`.trim()}>{subtitle}</p>
      )}
    </div>
  );
};

export default PageHeading;
