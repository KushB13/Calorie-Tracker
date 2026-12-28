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

/** A dot in a grid: full color once done, paler while only part of the goal is reached */
export function dotColor(token: string, share: number): string | undefined {
  if (share <= 0) return undefined;
  const color = `var(--color-${token})`;
  return share >= 1 ? color : `color-mix(in srgb, ${color} ${Math.round(20 + share * 35)}%, transparent)`;
}

export const habitColor = (name: string): string => `var(--color-${habitToken(name)})`;
