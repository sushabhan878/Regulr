/** Cache tags shared by the public read paths and the admin write paths. */
export const TAGS = {
  restaurant: 'restaurant',
  menu: 'menu',
  offers: 'offers',
  tables: 'tables',
  /** Account state: membership, role, whether a password has changed. */
  accounts: 'accounts',
  /** Which hostname answers for which restaurant. */
  domains: 'domains',
} as const;

export type CacheTag = (typeof TAGS)[keyof typeof TAGS];
