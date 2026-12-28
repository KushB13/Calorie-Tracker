import {
  Apple, Bath, Bed, Bike, BookOpen, Brain, Brush, Code, Coffee, Droplet, Dumbbell, Flower2, Footprints,
  GraduationCap, Hammer, Heart, House, Languages, Leaf, Moon, Music, NotebookPen, PawPrint, Phone, PiggyBank,
  Pill, ShowerHead, Smartphone, Sparkles, Star, PersonStanding, Sun, Users, Utensils, type LucideIcon,
} from 'lucide-react';
import type { HabitRepeat } from '@/types';

/** Saved by name, so an icon can be redrawn but never renamed. */
export const HABIT_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  star: { label: 'Star', icon: Star },
  book: { label: 'Book', icon: BookOpen },
  brain: { label: 'Mind', icon: Brain },
  stretch: { label: 'Stretch', icon: PersonStanding },
  walk: { label: 'Steps', icon: Footprints },
  bike: { label: 'Bike', icon: Bike },
  dumbbell: { label: 'Dumbbell', icon: Dumbbell },
  heart: { label: 'Heart', icon: Heart },
  pill: { label: 'Pill', icon: Pill },
  water: { label: 'Drop', icon: Droplet },
  apple: { label: 'Apple', icon: Apple },
  cook: { label: 'Cooking', icon: Utensils },
  coffee: { label: 'Coffee', icon: Coffee },
  sun: { label: 'Sun', icon: Sun },
  moon: { label: 'Moon', icon: Moon },
  bed: { label: 'Bed', icon: Bed },
  shower: { label: 'Shower', icon: ShowerHead },
  bath: { label: 'Bath', icon: Bath },
  journal: { label: 'Notebook', icon: NotebookPen },
  study: { label: 'Study', icon: GraduationCap },
  language: { label: 'Language', icon: Languages },
  code: { label: 'Code', icon: Code },
  music: { label: 'Music', icon: Music },
  art: { label: 'Brush', icon: Brush },
  screen: { label: 'Screen', icon: Smartphone },
  call: { label: 'Phone call', icon: Phone },
  people: { label: 'People', icon: Users },
  pet: { label: 'Paw', icon: PawPrint },
  home: { label: 'Home', icon: House },
  tidy: { label: 'Tidy', icon: Sparkles },
  repair: { label: 'Tools', icon: Hammer },
  garden: { label: 'Garden', icon: Flower2 },
  leaf: { label: 'Leaf', icon: Leaf },
  money: { label: 'Savings', icon: PiggyBank },
};

export const HABIT_COLORS: Record<string, string> = {
  green: 'Green',
  sky: 'Blue',
  purple: 'Purple',
  pink: 'Pink',
  coral: 'Coral',
  yellow: 'Yellow',
  lime: 'Lime',
  sand: 'Sand',
};

export const habitIcon = (name: string): LucideIcon => (HABIT_ICONS[name] ?? HABIT_ICONS.star).icon;

export const habitColor = (name: string): string =>
  `var(--color-habit-${name in HABIT_COLORS ? name : 'green'})`;

export interface HabitIdea {
  name: string;
  icon: string;
  color: string;
  repeat: HabitRepeat;
}

const daily: HabitRepeat = { kind: 'daily' };

/** To start from. Each opens the form, where everything can be changed. */
export const HABIT_IDEAS: HabitIdea[] = [
  { name: 'Read', icon: 'book', color: 'sky', repeat: daily },
  { name: 'Stretch', icon: 'stretch', color: 'coral', repeat: daily },
  { name: 'Meditate', icon: 'brain', color: 'purple', repeat: daily },
  { name: 'Go for a walk', icon: 'walk', color: 'green', repeat: { kind: 'times', times: 4, per: 'week' } },
  { name: 'Journal', icon: 'journal', color: 'yellow', repeat: daily },
  { name: 'No phone in bed', icon: 'screen', color: 'pink', repeat: daily },
  { name: 'Call family', icon: 'call', color: 'lime', repeat: { kind: 'times', times: 1, per: 'week' } },
];
