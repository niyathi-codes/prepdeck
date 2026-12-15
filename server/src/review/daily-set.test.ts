import { describe, expect, it } from 'vitest';
import { dailyBudget } from './daily-set.js';

describe('dailyBudget', () => {
  it('starts the day with 20 cards, 10 of them new at most', () => {
    expect(dailyBudget({ doneToday: 0, newToday: 0, extraRound: false })).toEqual({
      cards: 20,
      newCards: 10,
    });
  });

  it('shrinks as you practise', () => {
    expect(dailyBudget({ doneToday: 15, newToday: 4, extraRound: false })).toEqual({
      cards: 5,
      newCards: 5,
    });
    expect(dailyBudget({ doneToday: 12, newToday: 10, extraRound: false })).toEqual({
      cards: 8,
      newCards: 0,
    });
  });

  it('never goes below zero', () => {
    expect(dailyBudget({ doneToday: 30, newToday: 12, extraRound: false })).toEqual({
      cards: 0,
      newCards: 0,
    });
  });

  it('gives a fresh 10 for an extra round', () => {
    expect(dailyBudget({ doneToday: 30, newToday: 12, extraRound: true })).toEqual({
      cards: 10,
      newCards: 10,
    });
  });
});
