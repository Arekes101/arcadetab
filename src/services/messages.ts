/** Messages between the popup, the arcade window and the service worker. */
export type ArcadeMessage =
  | { type: 'open-arcade'; route: string }
  | { type: 'navigate'; route: string };
