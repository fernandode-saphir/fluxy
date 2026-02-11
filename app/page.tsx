'use client';

import { useState, useMemo, useEffect } from 'react';
import { CHANNELS, GROUPS } from '@/lib/data';
import { Channel } from '@/types';
import PlayerCard from '@/components/PlayerCard';
import SearchBar from '@/components/SearchBar';
import CategoriesTabs from '@/components/CategoriesTabs';
import ChannelList from '@/components/ChannelList';
import { Search, MonitorPlay } from 'lucide-react';

export default function Home() {
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>('Tous');
  const [searchTerm, setSearchTerm] = useState('');
  const [favorites, setFavorites] = useState<string[]>([]);
  const [isClient, setIsClient] = useState(false);

  // Load favorites from localStorage
  useEffect(() => {
    setIsClient(true);
    const saved = localStorage.getItem('fluxy_favorites');
    if (saved) {
        try {
            setFavorites(JSON.parse(saved));
        } catch (e) {
            console.error('Failed to parse favorites', e);
        }
    }
  }, []);

  // Save favorites
  const toggleFavorite = (channelId: string) => {
    const newFavorites = favorites.includes(channelId)
        ? favorites.filter(id => id !== channelId)
        : [...favorites, channelId];
    
    setFavorites(newFavorites);
    localStorage.setItem('fluxy_favorites', JSON.stringify(newFavorites));
  };

  // 1. Filter Channels
  const filteredChannels = useMemo(() => {
    let filtered = CHANNELS;

    if (activeCategory === 'Favoris') {
        filtered = filtered.filter(c => favorites.includes(c.id));
    } else if (activeCategory !== 'Tous') {
      filtered = filtered.filter(c => c.group === activeCategory);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(c => 
        c.name.toLowerCase().includes(lower) || 
        c.group.toLowerCase().includes(lower)
      );
    }

    return filtered;
  }, [activeCategory, searchTerm, favorites]);

  // 2. Compute Counts
  const counts = useMemo(() => {
    const c: Record<string, number> = { 
        total: CHANNELS.length,
        'Favoris': favorites.length 
    };
    CHANNELS.forEach(ch => {
        c[ch.group] = (c[ch.group] || 0) + 1;
    });
    return c;
  }, [favorites]); // Re-compute when favorites change

  // 3. Auto-select first channel on load (client-side only)
  useEffect(() => {
    if (!selectedChannel && filteredChannels.length > 0) {
      setSelectedChannel(filteredChannels[0]);
    }
  }, [filteredChannels, selectedChannel]); 

  // Add "Favoris" to groups
  const displayedGroups = useMemo(() => ['Favoris', ...GROUPS], []);

  // 4. Navigation Handlers
  const handleNext = () => {
      if (!selectedChannel || filteredChannels.length === 0) return;
      const currentIndex = filteredChannels.findIndex(c => c.id === selectedChannel.id);
      const nextIndex = (currentIndex + 1) % filteredChannels.length;
      setSelectedChannel(filteredChannels[nextIndex]);
  };

  const handlePrev = () => {
      if (!selectedChannel || filteredChannels.length === 0) return;
      const currentIndex = filteredChannels.findIndex(c => c.id === selectedChannel.id);
      const prevIndex = (currentIndex - 1 + filteredChannels.length) % filteredChannels.length;
      setSelectedChannel(filteredChannels[prevIndex]);
  };

  if (!isClient) return null; // Prevent hydration mismatch

  return (
    <div className="flex h-screen w-full flex-col bg-background text-foreground overflow-hidden">
      {/* Header */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-neutral-800 px-6 bg-black/50 backdrop-blur-md z-50">
        <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
                <MonitorPlay className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white">
                Fluxy <span className="text-primary">.</span>
            </h1>
        </div>
        
        <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-neutral-900 border border-neutral-800">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-xs font-medium text-neutral-400">Serveur connecté</span>
            </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 overflow-hidden">
        {/* Desktop Layout: 2 Columns */}
        <div className="grid h-full w-full grid-cols-1 md:grid-cols-12 md:divide-x divide-neutral-800 overflow-hidden">
            
            {/* Left Column: Player (60% ~ col-span-7 or 8) */}
            <section className="relative flex flex-col justify-center overflow-hidden bg-black md:col-span-8 p-4 md:p-6 lg:p-8">
                <div className="relative aspect-video w-full max-h-full rounded-2xl overflow-hidden shadow-2xl bg-neutral-900">
                     <PlayerCard 
                        channel={selectedChannel} 
                        onNext={handleNext}
                        onPrev={handlePrev}
                     />
                </div>
            </section>

            {/* Right Column: List (40% ~ col-span-4 or 5) */}
            <section className="flex flex-col bg-neutral-950/50 md:col-span-4 overflow-hidden">
                {/* Search & Tabs Fixed Header */}
                <div className="flex flex-col gap-4 p-4 md:p-6 border-b border-neutral-800 bg-neutral-950/80 backdrop-blur-xl z-10">
                    <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />
                    <CategoriesTabs 
                        categories={displayedGroups} 
                        activeCategory={activeCategory} 
                        setActiveCategory={setActiveCategory}
                        counts={counts}
                    />
                </div>

                {/* Scrollable List */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 scrollbar-thin scrollbar-thumb-neutral-800 scrollbar-track-transparent">
                     <div className="mb-4 text-xs font-medium text-neutral-500 uppercase tracking-wider">
                        {filteredChannels.length} Chaînes disponibles
                     </div>
                     <ChannelList 
                        channels={filteredChannels} 
                        selectedChannel={selectedChannel} 
                        onSelectChannel={setSelectedChannel}
                        favorites={favorites}
                        onToggleFavorite={toggleFavorite}
                     />
                </div>
            </section>
        </div>
      </main>
    </div>
  );
}