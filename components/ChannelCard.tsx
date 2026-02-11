'use client';

import { Channel } from '@/types';
import { cn } from '@/lib/utils';
import { Play, Heart, Tv } from 'lucide-react';
import { useState } from 'react';

interface ChannelCardProps {
  channel: Channel;
  isSelected: boolean;
  isFavorite: boolean;
  onClick: () => void;
  onToggleFavorite: (e: React.MouseEvent) => void;
}

export default function ChannelCard({ channel, isSelected, isFavorite, onClick, onToggleFavorite }: ChannelCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative flex w-full items-center gap-3 rounded-xl p-3 text-left transition-all duration-200 border border-transparent cursor-pointer",
        isSelected
          ? "bg-white/5 border-primary/50 shadow-[0_0_15px_-5px_var(--color-primary)]"
          : "hover:bg-neutral-900 border-neutral-900 hover:border-neutral-800"
      )}
    >
      {/* Logo */}
      <div className={cn(
          "relative flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-neutral-950 p-1 transition-colors",
          isSelected ? "bg-black" : ""
      )}>
        {!imgError && channel.logo ? (
            <img 
                src={channel.logo} 
                alt={channel.name} 
                className="h-full w-full object-contain"
                loading="lazy"
                onError={() => setImgError(true)}
            />
        ) : (
            <Tv className="h-6 w-6 text-neutral-700" />
        )}
        
        {/* Play Overlay */}
        <div className={cn(
            "absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity",
            isSelected ? "opacity-0" : "opacity-0 group-hover:opacity-100"
        )}>
            <Play className="h-4 w-4 text-white fill-white" />
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <span className={cn(
            "truncate font-medium transition-colors",
            isSelected ? "text-primary" : "text-neutral-200 group-hover:text-white"
        )}>
            {channel.name}
        </span>
        <span className="truncate text-xs text-neutral-500 group-hover:text-neutral-400">
            {channel.group}
        </span>
      </div>

       {/* Favorite Button */}
       <button 
        onClick={onToggleFavorite}
        className={cn(
            "flex items-center justify-center p-2 rounded-full transition-all opacity-0 group-hover:opacity-100",
            isFavorite ? "opacity-100 text-red-500 hover:bg-neutral-800" : "text-neutral-500 hover:text-red-500 hover:bg-neutral-800"
        )}
      >
          <Heart className={cn("h-4 w-4", isFavorite ? "fill-current" : "")} />
      </button>

      {/* Status Indicators */}
      {isSelected && (
          <div className="flex h-2 w-2 shrink-0 animate-pulse rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]"></div>
      )}
    </div>
  );
}
