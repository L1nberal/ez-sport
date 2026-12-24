/** The time of day a player has chosen, in the order the button goes through them. */
export const MOOD_IDS = ['day', 'sunset', 'night'] as const;
export type MoodId = (typeof MOOD_IDS)[number];

export const nextMood = (id: MoodId): MoodId => MOOD_IDS[(MOOD_IDS.indexOf(id) + 1) % MOOD_IDS.length]!;
