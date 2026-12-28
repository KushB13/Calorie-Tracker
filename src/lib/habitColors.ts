/** The colors a habit can have, by the name that is saved. Apart from the icons, so the `+` menu stays small. */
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

/** Token name, such as `habit-sky` */
export const habitToken = (name: string): string => `habit-${name in HABIT_COLORS ? name : 'green'}`;

export const habitColor = (name: string): string => `var(--color-${habitToken(name)})`;
