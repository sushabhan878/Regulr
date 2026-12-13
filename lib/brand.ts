/**
 * The platform's own name and contact details, for the landing page.
 * Set them in the environment; nothing here is a restaurant's.
 */
export const brand = {
  name: process.env.NEXT_PUBLIC_BRAND_NAME || 'QR Menu',
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || '',
  /** Digits with country code, e.g. 919876543210, for a WhatsApp link. */
  contactWhatsApp: (process.env.NEXT_PUBLIC_CONTACT_WHATSAPP || '').replace(/\D/g, ''),
};
