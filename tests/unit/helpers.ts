import type { AppState } from '../../src/domain/types';
import { initialState } from '../../src/domain/initial';
import { reducer, type Action } from '../../src/domain/reducer';

export function makeIds(prefix = 'id'): () => string {
  let n = 0;
  return () => `${prefix}${++n}`;
}

export const T0 = new Date('2026-11-23T10:00:00+01:00').getTime(); // un lundi
export const DAY = 86_400_000;

export function fresh(): AppState {
  return initialState(new Date(T0), [], makeIds('init'));
}

export function run(state: AppState, ...actions: Action[]): AppState {
  return actions.reduce(reducer, state);
}

let seq = 0;
export function addAction(state: AppState, name: string, extra: Partial<Extract<Action, { type: 'item/add' }>> = {}): Action {
  return { type: 'item/add', listId: state.activeListId, id: `it${++seq}`, at: T0, name, quantity: null, aisle: 'autre', by: null, ...extra };
}
