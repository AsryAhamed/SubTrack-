/**
 * Quick-start presets and the icon vocabulary. Tiles use original glyphs in each
 * service's familiar colour; no third-party logo artwork is bundled.
 */
import type { Category, ServiceIconSpec } from '@/types';

export const ICON_COLORS = [
  '#4B43D1',
  '#0A66C2',
  '#0E7C86',
  '#1B7F4B',
  '#B25E09',
  '#C2410C',
  '#C81E3A',
  '#B0306F',
  '#6B3FA0',
  '#3A3A3F',
] as const;

export interface ServicePreset {
  id: string;
  name: string;
  category: Category;
  icon: ServiceIconSpec;
}

const preset = (
  id: string,
  name: string,
  category: Category,
  glyph: string,
  color: string,
): ServicePreset => ({ id, name, category, icon: { glyph, color } });

export const SERVICE_PRESETS: ServicePreset[] = [
  preset('netflix', 'Netflix', 'Entertainment', 'monogram', '#C40812'),
  preset('spotify', 'Spotify', 'Music', 'audio', '#14833B'),
  preset('youtube', 'YouTube Premium', 'Entertainment', 'play', '#D9002B'),
  preset('icloud', 'iCloud', 'Cloud Storage', 'cloud', '#1F7AD6'),
  preset('chatgpt', 'ChatGPT', 'AI Tools', 'sparkles', '#0D7F63'),
  preset('microsoft365', 'Microsoft 365', 'Productivity', 'grid', '#C2410C'),
  preset('googleone', 'Google One', 'Cloud Storage', 'drive', '#2563C9'),
  preset('disney', 'Disney+', 'Entertainment', 'monogram', '#1B3A9E'),
  preset('applemusic', 'Apple Music', 'Music', 'music', '#D6203A'),
  preset('primevideo', 'Prime Video', 'Entertainment', 'tv', '#0B6E99'),
  preset('claude', 'Claude', 'AI Tools', 'bot', '#A8502F'),
  preset('github', 'GitHub', 'Developer', 'code', '#2B3137'),
  preset('notion', 'Notion', 'Productivity', 'monogram', '#262626'),
  preset('adobe', 'Adobe Creative Cloud', 'Productivity', 'pen', '#C8160C'),
  preset('dropbox', 'Dropbox', 'Cloud Storage', 'box', '#0A55D1'),
  preset('gym', 'Gym Membership', 'Health & Fitness', 'dumbbell', '#6B3FA0'),
];

export const CATEGORY_DEFAULT_GLYPHS: Record<Category, string> = {
  Entertainment: 'film',
  Music: 'music',
  Productivity: 'grid',
  'Cloud Storage': 'cloud',
  'AI Tools': 'sparkles',
  Developer: 'code',
  'News & Reading': 'news',
  'Health & Fitness': 'health',
  Education: 'education',
  Gaming: 'game',
  Utilities: 'zap',
  Finance: 'wallet',
  Other: 'repeat',
};

export const DEFAULT_ICON: ServiceIconSpec = { glyph: 'monogram', color: ICON_COLORS[0] };
