import React from 'react';
import {
  Briefcase,
  Gem,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';

interface CategoryIconProps {
  iconKey: string;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ iconKey, className = 'w-7 h-7' }) => {
  switch (iconKey) {
    case 'dress':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 4l2 4h4l2-4" />
          <path d="M14 8l-2 6h8l-2-6" />
          <path d="M12 14L7 27c3 1.2 15 1.2 18 0l-5-13" />
          <path d="M12.5 14h7" />
        </svg>
      );
    case 'suit':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M16 6a2.5 2.5 0 0 0-2 4l-9 7a2 2 0 0 0 1.2 3.6h19.6A2 2 0 0 0 27 17l-9-7" />
          <path d="M10 20.6V26h12v-5.4" />
        </svg>
      );
    case 'blouse':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M11 6l5 3 5-3 6 5-3 4-3-2v13H11V13l-3 2-3-4 6-5z" />
          <path d="M16 9v6" />
        </svg>
      );
    case 'pants':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M9 5h14l1 22h-6l-2-12-2 12H8L9 5z" />
          <path d="M9 9h14" />
        </svg>
      );
    case 'skirt':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10 6h12l4 20c-4 1.5-16 1.5-20 0L10 6z" />
          <path d="M10 10h12" />
          <path d="M14 10l-2 16M18 10l2 16" />
        </svg>
      );
    case 'shoes':
      return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M5 22v-5c2 0 4 2 7 2 4 0 8-5 11-9l4 4c-3 4-5 7-7 9l6 1v2H14l-5-4H7v4H5z" />
        </svg>
      );
    case 'bag':
      return <ShoppingBag className={className} strokeWidth={1.5} aria-hidden="true" />;
    case 'accessory':
      return <Gem className={className} strokeWidth={1.5} aria-hidden="true" />;
    case 'new':
      return <Star className={className} strokeWidth={1.5} aria-hidden="true" />;
    case 'briefcase':
      return <Briefcase className={className} strokeWidth={1.5} aria-hidden="true" />;
    default:
      return <Sparkles className={className} strokeWidth={1.5} aria-hidden="true" />;
  }
};
