import type { AppState, Recipe } from './types';
import { AISLES } from './types';
import { mondayOf } from './dates';

export const SCHEMA_VERSION = 1;

export const MEMBER_COLORS = ['#2f6b4f', '#c4572f', '#3a5f9e', '#b08a1e', '#8a4b8f', '#2d8a8a'] as const;

export const LIST_EMOJIS = ['🛒', '🥕', '🥖', '💊', '🏠', '🎉', '🧺', '🐟'] as const;

export function initialState(now: Date, recipes: readonly Recipe[], makeId: () => string): AppState {
  const listId = makeId();
  const meId = makeId();
  return {
    version: SCHEMA_VERSION,
    lists: [{ id: listId, name: 'Supermarché', emoji: '🛒', items: [], aisleOrder: [...AISLES], createdAt: now.getTime() }],
    activeListId: listId,
    members: [{ id: meId, name: 'Moi', color: 0 }],
    trips: [],
    recipes: [...recipes],
    plan: { weekOf: mondayOf(now), meals: [] },
    settings: { householdName: 'Notre foyer', defaultServings: 4, theme: 'auto', me: meId },
    memory: {},
  };
}
