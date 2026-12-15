// Practice is a small daily set, so a big backlog never shows up as one scary number
export const DAILY_LIMIT = 20;
export const NEW_PER_DAY = 10;
export const EXTRA_ROUND = 10;

type Progress = { doneToday: number; newToday: number; extraRound: boolean };

// How many already-seen cards and brand-new cards can still join today's set
export function dailyBudget({ doneToday, newToday, extraRound }: Progress) {
  if (extraRound) return { cards: EXTRA_ROUND, newCards: EXTRA_ROUND };

  const cards = Math.max(0, DAILY_LIMIT - doneToday);
  const newCards = Math.min(cards, Math.max(0, NEW_PER_DAY - newToday));
  return { cards, newCards };
}
