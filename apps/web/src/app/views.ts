export type View =
  | 'goals'
  | 'home'
  | 'stats'
  | 'profile'
  | 'profileEdit'
  | 'classes'
  | 'pillars'
  | 'finances'
  | 'workouts'
  | 'rest'
  | 'knowledge'
  /** Edição de um livro: `/conhecimento/livro/<id>`. */
  | 'bookEdit'
  | 'settings';
export const pillarViews: View[] = [
  'pillars',
  'finances',
  'workouts',
  'rest',
  'knowledge',
];
