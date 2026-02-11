'use client';

import { Channel } from '@/types';
import ChannelCard from './ChannelCard';

interface ChannelListProps {
  channels: Channel[];
  selectedChannel: Channel | null;
  favorites: string[];
  onSelectChannel: (channel: Channel) => void;
  onToggleFavorite: (channelId: string) => void;
}

export default function ChannelList({ channels, selectedChannel, favorites, onSelectChannel, onToggleFavorite }: ChannelListProps) {
  if (channels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center text-neutral-500">
        <p>Aucune chaîne trouvée</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 pr-2">
      {channels.map((channel) => (
        <ChannelCard
          key={channel.id}
          channel={channel}
          isSelected={selectedChannel?.id === channel.id}
          isFavorite={favorites.includes(channel.id)}
          onClick={() => onSelectChannel(channel)}
          onToggleFavorite={(e: React.MouseEvent) => {
              e.stopPropagation();
              onToggleFavorite(channel.id);
          }}
        />
      ))}
    </div>
  );
}
