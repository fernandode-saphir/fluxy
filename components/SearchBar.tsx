'use client';

import { Search } from 'lucide-react';

interface SearchBarProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
}

export default function SearchBar({ searchTerm, setSearchTerm }: SearchBarProps) {
  return (
    <div className="relative w-full">
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
        <Search className="h-5 w-5 text-neutral-400" />
      </div>
      <input
        type="text"
        className="block w-full rounded-xl border-none bg-neutral-900 py-3 pl-10 pr-3 text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary transition-all"
        placeholder="Rechercher une chaîne..."
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />
    </div>
  );
}
