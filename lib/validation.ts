/**
 * Every request body is parsed through one of these before it touches the DB.
 */
import { z } from 'zod';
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
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return false;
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
  /** Optional: only used for the birthday offer. */
  dob: dobSchema.optional().nullable(),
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
  expectedBillId: uuid.nullable().optional(),
  expectedTotal: z.number().int().nonnegative().optional(),
  tableToken: z.string().trim().min(4).max(64).optional().nullable(),
  items: z.array(cartLineSchema).min(1, 'Your cart is empty').max(60),
  offerCode: z.string().trim().max(32).optional().nullable(),
  offerId: uuid.optional().nullable(),
  note: z.string().trim().max(240).optional().nullable(),
  /**
   * Where the bill goes, for a guest verified before emails were collected.
   * Ignored when the guest already has an email on file.
   */
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(200).optional().nullable(),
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
 * Website settings: none, their own site elsewhere, or one built here.
 * The built website itself is checked by sanitizeDoc in lib/site/doc.ts.
 */
export const websiteSchema = z.object({
  mode: z.enum(['none', 'external', 'hosted']),
  /** `external` mode: their own site. Checked only when that mode is chosen. */
  url: z.string().trim().max(500).optional(),
});

/** Start the builder from a template. Replaces the working copy. */
export const startSiteSchema = z.object({
  template: z.custom<import('@/lib/site/templates').TemplateId>(isTemplateId, 'Pick a template'),
});

/** An autosave from the builder. `doc` is sanitised separately. */
export const saveDraftSchema = z.object({
  doc: z.record(z.string(), z.unknown()),
  revision: z.string().max(64),
});

export const publishDraftSchema = z.object({
  revision: z.string().max(64),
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
