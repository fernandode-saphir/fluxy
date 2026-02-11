'use client';

import { Category } from '@/types';
import { cn } from '@/lib/utils';
import { useRef } from 'react';

interface CategoriesTabsProps {
  categories: Category[];
  activeCategory: Category;
  setActiveCategory: (category: Category) => void;
  counts: Record<string, number>;
}

export default function CategoriesTabs({ categories, activeCategory, setActiveCategory, counts }: CategoriesTabsProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const tabs = ['Tous', ...categories.filter(c => c !== 'Favoris')];
  // Insert Favoris nicely if present
  if (categories.includes('Favoris')) {
      tabs.splice(1, 0, 'Favoris');
  }

  return (
    <div 
        ref={scrollContainerRef}
        className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide no-scrollbar -mx-1 px-1"
    >
      {tabs.map((category) => (
        <button
          key={category}
          onClick={() => setActiveCategory(category)}
          className={cn(
            "flex items-center whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-all",
            activeCategory === category
              ? "bg-primary text-black shadow-lg shadow-primary/20"
              : category === 'Favoris' ? "bg-red-500/10 text-red-500 hover:bg-red-500/20" : "bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200"
          )}
        >
          {category}
          <span className={cn(
              "ml-2 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 text-[10px]",
              activeCategory === category 
                ? "bg-black/20 text-black font-bold" 
                : category === 'Favoris' ? "bg-red-500/20 text-red-500" : "bg-neutral-800 text-neutral-500"
          )}>
            {category === 'Tous' ? counts['total'] : counts[category] || 0}
          </span>
        </button>
      ))}
    </div>
  );
}
