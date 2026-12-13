/** The platform domain, for menu links and address previews. Optional. */
export const platformDomain = () =>
  (process.env.PLATFORM_DOMAIN || '').trim().toLowerCase().replace(/\.$/, '') || null;
