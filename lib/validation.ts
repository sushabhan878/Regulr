/**
 * Every request body is parsed through one of these before it touches the DB.
 */
import { z } from 'zod';
import { imageUrlProblem, mapEmbedProblem, normalizeLink } from '@/lib/safe-url';
import { isTemplateId } from '@/lib/site/templates';
import { normaliseMobile } from './utils';

export const uuid = z.string().uuid('Not a valid id');

export const mobileSchema = z
  .string()
  .trim()
  .min(10, 'Enter a valid mobile number')
  .transform((v, ctx) => {
    const n = normaliseMobile(v);
    if (!n) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid mobile number' });
      return z.NEVER;
    }
    return n;
  });

export const dobSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the date picker')
  .refine((v) => {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return false;
    const age = (Date.now() - d.getTime()) / (365.25 * 864e5);
    return age >= 5 && age <= 110;
  }, 'Check the date of birth');

/* ------------------------------ public ---------------------------------- */

export const otpSendSchema = z.object({
  mobile: mobileSchema,
  /** Where the code goes, unless this number already has an email on file. */
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200),
});

export const otpVerifySchema = z.object({
  mobile: mobileSchema,
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  name: z.string().trim().min(2, 'Enter your name').max(80),
  dob: dobSchema,
  consent: z.literal(true, {
    error: 'Please accept the privacy notice',
  }),
});

export const cartLineSchema = z.object({
  menuItemId: uuid,
  quantity: z.number().int().min(1).max(50),
  note: z.string().trim().max(140).optional(),
});

export const createOrderSchema = z.object({
  tableToken: z.string().trim().min(4).max(64).optional().nullable(),
  items: z.array(cartLineSchema).min(1, 'Your cart is empty').max(60),
  offerCode: z.string().trim().max(32).optional().nullable(),
  offerId: uuid.optional().nullable(),
  note: z.string().trim().max(240).optional().nullable(),
});

export const quoteSchema = z.object({
  items: z.array(cartLineSchema).min(1).max(60),
  offerCode: z.string().trim().max(32).optional().nullable(),
  offerId: uuid.optional().nullable(),
});

export const spinSchema = z.object({});

/* ------------------------------- admin ---------------------------------- */

export const loginSchema = z.object({
  email: z.string().trim().email('Enter your email'),
  // No minimum: this one is being checked, not chosen. The cap matches the
  // one passwordProblem() already applies when a password is set - sign-in is
  // the single password path that never runs through it, so without this an
  // arbitrarily long string reaches scrypt.
  password: z.string().min(1, 'Enter your password').max(200),
  /** Only sent by someone whose login holds more than one restaurant. */
  restaurantId: z.string().uuid().optional(),
});

export const switchRestaurantSchema = z.object({
  restaurantId: z.string().uuid(),
});

export const accountNameSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(80),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: z.string().min(1, 'Enter a new password'),
});

export const domainSchema = z.object({
  hostname: z.string().trim().min(1, 'Enter a domain name').max(253),
  surface: z.enum(['menu', 'admin', 'site']),
});

/* ------------------------------ the website ------------------------------- */

/**
 * The copy on a hosted template.
 *
 * Every field optional, every one trimmed, and the three kinds of URL checked
 * against what the page's CSP will actually load - see lib/safe-url.ts for why
 * that check lives there rather than being left to the browser.
 */
export const siteContentSchema = z.object({
  name: z.string().trim().max(100).optional(),
  logoUrl: z.string().trim().max(500).refine((v) => imageUrlProblem(v) === null, {
    message: 'Use an uploaded logo or a supported image address',
  }).optional(),
  accent: z.string().trim().regex(/^(?:#[0-9a-fA-F]{6})?$/, 'Enter a hex color such as #ad5138').optional(),
  eyebrow: z.string().trim().max(80).optional(),
  headline: z.string().trim().max(120, 'Keep the headline under 120 characters').optional(),
  subline: z.string().trim().max(280, 'Keep this under 280 characters').optional(),
  heroImageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => imageUrlProblem(v) === null, {
      message: 'Upload the hero image here rather than pasting a link',
    })
    .optional(),
  ctaLabel: z.string().trim().max(40, 'Keep the button text short').optional(),
  aboutTitle: z.string().trim().max(80).optional(),
  aboutBody: z.string().trim().max(2400, 'That is longer than a website wants').optional(),
  aboutImageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => imageUrlProblem(v) === null, {
      message: 'Upload that image here rather than pasting a link',
    })
    .optional(),
  highlights: z
    .array(
      z.object({
        title: z.string().trim().max(60, 'Keep each title short').default(''),
        body: z.string().trim().max(220, 'Keep each one to a sentence or two').default(''),
      }),
    )
    .max(4, 'Four is the most a template shows')
    .optional(),
  quote: z.string().trim().max(300).optional(),
  quoteBy: z.string().trim().max(60).optional(),
  gallery: z
    .array(
      z
        .string()
        .trim()
        .max(500)
        .refine((v) => imageUrlProblem(v) === null, {
          message: 'Gallery pictures have to be uploaded here',
        }),
    )
    .max(8, 'Eight pictures is the most a template shows')
    .optional(),
  bookingUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === '' || 'url' in normalizeLink(v), {
      message: 'Enter a full booking address, like https://...',
    })
    .optional(),
  bookingLabel: z.string().trim().max(40).optional(),
  mapEmbedUrl: z
    .string()
    .trim()
    .max(1200)
    .refine((v) => mapEmbedProblem(v) === null, {
      message: 'Use the embed address from Google Maps → Share → Embed a map',
    })
    .optional(),
  showMenu: z.boolean().optional(),
  showAbout: z.boolean().optional(),
  showHighlights: z.boolean().optional(),
  showQuote: z.boolean().optional(),
  showGallery: z.boolean().optional(),
  showOffers: z.boolean().optional(),
  showVisit: z.boolean().optional(),
  menuTitle: z.string().trim().max(80).optional(),
  galleryTitle: z.string().trim().max(80).optional(),
  visitTitle: z.string().trim().max(80).optional(),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(160).optional(),
});

export const siteDesignSchema = z.object({
  template: z.custom<import('@/lib/site/templates').TemplateId>(isTemplateId, 'Pick a template'),
  content: siteContentSchema,
});

export const publishSiteSchema = siteDesignSchema.extend({
  revision: z.string().regex(/^[a-f0-9]{64}$/),
});

export const websiteSchema = z.object({
  mode: z.enum(['none', 'external', 'hosted']),
  /** `external` mode: their own site. Checked only when that mode is chosen. */
  url: z.string().trim().max(500).optional(),
  template: z
    .string()
    .trim()
    .max(40)
    .refine((v) => v === '' || isTemplateId(v), { message: 'Pick one of the templates' })
    .optional(),
  content: siteContentSchema.optional(),
});

/* --------------------------- platform console ---------------------------- */

export const provisionSchema = z.object({
  name: z.string().trim().min(2, 'Enter the restaurant name').max(80),
  slug: z.string().trim().toLowerCase().min(1, 'Choose an address').max(40),
  ownerName: z.string().trim().min(1, "Enter the owner's name").max(80),
  ownerEmail: z.string().trim().email("Enter the owner's email").max(200),
  phone: z.string().trim().max(20).optional(),
  city: z.string().trim().max(80).optional(),
  starter: z.boolean().default(false),
});

/** The landing page's Get started form. */
export const signupSchema = z.object({
  restaurantName: z.string().trim().min(2, 'Enter your restaurant’s name').max(80),
  ownerName: z.string().trim().min(1, 'Enter your name').max(80),
  email: z.string().trim().email('Enter your email').max(200),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{8,20}$/, 'Enter a phone number we can call'),
  city: z.string().trim().max(80).optional(),
  message: z.string().trim().max(1000).optional(),
  /** A hidden field people never fill in. Bots fill in everything. */
  website: z.string().max(200).optional(),
});

export type SignupInput = z.infer<typeof signupSchema>;

export const setPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(1, 'Choose a password').max(200),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(1, 'Set a new password'),
});

export const inviteSchema = z.object({
  email: z.string().trim().email('Enter their email'),
  name: z.string().trim().max(80).optional(),
  role: z.enum(['owner', 'manager', 'staff']).default('manager'),
  password: z.string().min(1, 'Set a starting password'),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(60),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.coerce.boolean().default(true),
});

export const menuItemSchema = z.object({
  categoryId: uuid,
  name: z.string().trim().min(1, 'Name is required').max(100),
  description: z.string().trim().max(400).optional().nullable(),
  /** Rupees in the form, minor units in the DB. */
  price: z.coerce.number().min(0).max(1_000_000),
  imageUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
  isVeg: z.coerce.boolean().default(true),
  tags: z.array(z.string().trim().max(24)).max(6).default([]),
  isAvailable: z.coerce.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

export const offerSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(100),
    description: z.string().trim().max(400).optional().nullable(),
    type: z.enum(['percent', 'flat', 'free_item']),
    value: z.coerce.number().min(0).max(1_000_000).default(0),
    freeItemId: uuid.or(z.literal('')).optional().nullable(),
    code: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{3,24}$/, 'Letters, digits, - and _ only')
      .or(z.literal(''))
      .optional()
      .nullable(),
    minOrder: z.coerce.number().min(0).max(1_000_000).default(0),
    audience: z.enum(['all', 'new', 'returning', 'birthday', 'win_back']),
    startsAt: z.string().trim().optional().nullable(),
    endsAt: z.string().trim().optional().nullable(),
    usageLimit: z.coerce.number().int().min(0).max(1_000_000).default(0),
    perCustomerLimit: z.coerce.number().int().min(0).max(1000).default(1),
    isActive: z.coerce.boolean().default(true),
    bannerUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
    isPrize: z.coerce.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'percent' && (v.value < 1 || v.value > 100)) {
      ctx.addIssue({
        path: ['value'],
        code: z.ZodIssueCode.custom,
        message: 'Percent must be between 1 and 100',
      });
    }
    if (v.type === 'flat' && v.value <= 0) {
      ctx.addIssue({
        path: ['value'],
        code: z.ZodIssueCode.custom,
        message: 'Enter the discount amount',
      });
    }
    if (v.type === 'free_item' && !v.freeItemId) {
      ctx.addIssue({
        path: ['freeItemId'],
        code: z.ZodIssueCode.custom,
        message: 'Pick the item to give away',
      });
    }
    if (v.startsAt && v.endsAt && new Date(v.startsAt) > new Date(v.endsAt)) {
      ctx.addIssue({
        path: ['endsAt'],
        code: z.ZodIssueCode.custom,
        message: 'End date is before the start date',
      });
    }
  });

export const tableSchema = z.object({
  number: z.coerce.number().int().min(1).max(999),
  label: z.string().trim().max(40).optional().nullable(),
  isActive: z.coerce.boolean().default(true),
});

export const bulkTableSchema = z
  .object({
    from: z.coerce.number().int().min(1).max(999),
    to: z.coerce.number().int().min(1).max(999),
  })
  // Without this, "tables 50 to 10" created nothing and reported
  // `skipped: -39`, because the count was derived from the range rather than
  // from the work done.
  .refine((v) => v.from <= v.to, {
    path: ['to'],
    message: 'The last table number must not be below the first',
  });

export const orderStatusSchema = z.object({
  status: z.enum(['new', 'preparing', 'ready', 'served', 'cancelled']),
});

export const profileSchema = z.object({
  name: z.string().trim().min(1, 'Restaurant name is required').max(100),
  tagline: z.string().trim().max(140).optional().nullable(),
  phone: z.string().trim().max(24).optional().nullable(),
  email: z.string().trim().email().or(z.literal('')).optional().nullable(),
  address: z.string().trim().max(240).optional().nullable(),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']).default('INR'),
  taxPercent: z.coerce.number().int().min(0).max(40).default(0),
  hours: z
    .partialRecord(
      z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
      z.object({
        open: z.string().regex(/^\d{2}:\d{2}$/),
        close: z.string().regex(/^\d{2}:\d{2}$/),
        closed: z.coerce.boolean(),
      }),
    )
    .optional(),
  social: z.record(z.string(), z.string().trim().max(200)).optional(),
});

export const appearanceSchema = z.object({
  theme: z.enum(['classic_warm', 'modern_dark', 'minimal_fresh']),
  accentColor: z
    .string()
    .trim()
    .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, 'Use a hex colour like #b4531f')
    .or(z.literal(''))
    .optional()
    .nullable(),
  logoUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
  coverUrl: z.string().trim().url().or(z.literal('')).optional().nullable(),
});

export const gamesConfigSchema = z.object({
  enabled: z.array(z.string().trim().max(32)).max(12),
  spin: z.object({
    enabled: z.coerce.boolean(),
    cooldownHours: z.coerce.number().int().min(1).max(720),
    prizes: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(40),
          weight: z.coerce.number().int().min(0).max(1000),
          offerId: uuid.or(z.literal('')).nullable().optional(),
        }),
      )
      .min(2, 'A wheel needs at least two segments')
      .max(8),
  }),
});

export const reorderSchema = z.object({
  ids: z.array(uuid).min(1).max(500),
});
