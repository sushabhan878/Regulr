/**
 * Server-side environment validation. Fails loudly at boot instead of
 * mysteriously at runtime. Never import this from a client component.
 */
import { z } from 'zod';

const schema = z.object({
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required (Neon connection string)'),

  /**
   * These two create the FIRST owner account and nothing else. Owners have
   * their own rows and their own hashed passwords after that, so a deployment
   * whose accounts are already set up does not need them at all - which is
   * why they are optional.
   */
  ADMIN_EMAIL: z.string().email('ADMIN_EMAIL must be an email address').optional(),
  ADMIN_PASSWORD: z
    .string()
    .min(10, 'ADMIN_PASSWORD must be at least 10 characters')
    .optional(),

  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  NEXT_PUBLIC_APP_URL: z.string().url().default('http://localhost:3000'),

  /**
   * Email (lib/email.ts). With a Resend key, signups email the owner their
   * login details; without one, development prints emails to the log and
   * production refuses signups rather than create accounts nobody can open.
   */
  RESEND_API_KEY: z.string().optional(),
  /** Defaults to "<brand> <no-reply@PLATFORM_DOMAIN>". */
  EMAIL_FROM: z.string().optional(),

  /**
   * The domain this platform runs on, e.g. `example.com`. Set it and each
   * restaurant becomes reachable at its own pair of addresses; leave it unset
   * and the deployment serves the single restaurant named by RESTAURANT_SLUG,
   * which is what local development does.
   */
  PLATFORM_DOMAIN: z.string().optional(),

  /**
   * How those addresses are shaped. See lib/hostnames.ts for why `flat` is
   * the default: it is the only one of the three a single free wildcard
   * certificate covers.
   */
  HOST_PATTERN: z.enum(['flat', 'sub', 'nested']).default('flat'),

  /** Only used when PLATFORM_DOMAIN is unset: the one restaurant to serve. */
  RESTAURANT_SLUG: z.string().default('demo'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(
      `Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env and fill it in.`,
    );
  }
  cached = parsed.data;
  return cached;
}

export const isProd = () => process.env.NODE_ENV === 'production';
