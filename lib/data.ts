import { Channel } from '../types';
import channelsData from './channels.json';

// Ensure the data matches the interface (or cast it if needed, though JSON import is usually `any` or strict depending on config)
export const CHANNELS: Channel[] = channelsData as Channel[];

// Helper to get unique groups
export const GROUPS = Array.from(new Set(CHANNELS.filter(c => c.group).map(c => c.group))).sort();
