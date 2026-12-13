/**
 * Setting up a new restaurant: the one step every way in shares.
 *
 * The platform console calls it for a deal done offline, and the landing
 * page's signup form calls it for a self-signup. Either way the restaurant, its
 * owner's account, the owner role, a starter menu and a set of tables are
 * written in ONE transaction: they all exist afterwards or none of them do,
 * so a failure halfway never leaves a restaurant nobody can sign into.
 */
import { revalidateTag } from 'next/cache';
import { db } from '@/db';
import {
  categories,
  diningTables,
  members,
  menuItems,
  restaurants,
  users,
  type OpeningHours,
  type Restaurant,
} from '@/db/schema';
import { randomToken } from '@/lib/admin/tokens';
import { TAGS } from '@/lib/cache';
import { normalizeEmail } from '@/lib/data/accounts';
import { invalidateSessions } from '@/lib/data/session-check';
import { NO_PASSWORD } from './password-links';
import { slugProblem } from './slug';

export type ProvisionInput = {
  name: string;
  slug: string;
  ownerEmail: string;
  ownerName: string;
  phone?: string | null;
  city?: string | null;
  /**
   * Sample categories, dishes and tables. Off unless asked for: self-signups
   * start empty, and the console offers it as a choice.
   */
  starter?: boolean;
  /**
   * A ready password hash for a NEW owner account (self-signup emails the
   * password). Without it a new owner gets a set-password link instead. An
   * existing account's password is never touched.
   */
  ownerPasswordHash?: string;
  /**
   * Runs inside the transaction once everything is written. Throw to undo it
   * all: self-signup sends the welcome email here, so a restaurant whose
   * owner never got their password is never left behind.
   */
  beforeCommit?: (created: { restaurant: Restaurant; ownerId: string; ownerIsNew: boolean }) => Promise<void>;
};

export type ProvisionResult =
  | {
      ok: true;
      restaurant: Restaurant;
      ownerId: string;
      /** False when the email already had an account: a group's second outlet. */
      ownerIsNew: boolean;
    }
  | { ok: false; field: 'slug'; message: string };

const OPEN = { open: '11:00', close: '23:00', closed: false };
const DEFAULT_HOURS: OpeningHours = {
  mon: OPEN, tue: OPEN, wed: OPEN, thu: OPEN, fri: OPEN, sat: OPEN, sun: OPEN,
};

const SAMPLE_NOTE = 'Sample dish. Edit or delete it under Menu.';

/** Minor units (paise). */
const STARTER_MENU: { category: string; items: { name: string; price: number; isVeg: boolean }[] }[] = [
  {
    category: 'Starters',
    items: [
      { name: 'Paneer Tikka', price: 24900, isVeg: true },
      { name: 'Chicken 65', price: 27900, isVeg: false },
    ],
  },
  {
    category: 'Main Course',
    items: [
      { name: 'Dal Makhani', price: 22900, isVeg: true },
      { name: 'Butter Chicken', price: 32900, isVeg: false },
    ],
  },
  { category: 'Desserts', items: [{ name: 'Gulab Jamun', price: 9900, isVeg: true }] },
  { category: 'Beverages', items: [{ name: 'Masala Chai', price: 4900, isVeg: true }] },
];

const STARTER_TABLES = 6;

export async function provisionRestaurant(input: ProvisionInput): Promise<ProvisionResult> {
  const slug = input.slug.trim().toLowerCase();
  const problem = slugProblem(slug);
  if (problem) return { ok: false, field: 'slug', message: problem };

  const email = normalizeEmail(input.ownerEmail);

  try {
    const result = await db.transaction(async (tx) => {
      const [restaurant] = await tx
        .insert(restaurants)
        .values({
          slug,
          name: input.name.trim(),
          phone: input.phone?.trim() || null,
          email,
          address: input.city?.trim() || null,
          hours: DEFAULT_HOURS,
        })
        .returning();

      // One person, one account: an owner adding a second outlet keeps the
      // password they already have. A new owner gets the password the caller
      // chose, or an account nobody can sign into until they use their
      // set-password link.
      const existing = await tx.query.users.findFirst({
        where: (u, { eq }) => eq(u.email, email),
      });
      let ownerId: string;
      if (existing) {
        ownerId = existing.id;
      } else {
        const [created] = await tx
          .insert(users)
          .values({
            email,
            name: input.ownerName.trim() || null,
            passwordHash: input.ownerPasswordHash ?? NO_PASSWORD,
          })
          .returning({ id: users.id });
        ownerId = created.id;
      }

      await tx
        .insert(members)
        .values({ userId: ownerId, restaurantId: restaurant.id, role: 'owner' })
        .onConflictDoNothing({ target: [members.userId, members.restaurantId] });

      if (input.starter === true) {
        for (const [i, section] of STARTER_MENU.entries()) {
          const [category] = await tx
            .insert(categories)
            .values({ restaurantId: restaurant.id, name: section.category, sortOrder: i })
            .returning({ id: categories.id });
          await tx.insert(menuItems).values(
            section.items.map((item, j) => ({
              restaurantId: restaurant.id,
              categoryId: category.id,
              name: item.name,
              description: SAMPLE_NOTE,
              price: item.price,
              isVeg: item.isVeg,
              tags: ['Sample'],
              sortOrder: j,
            })),
          );
        }
        await tx.insert(diningTables).values(
          Array.from({ length: STARTER_TABLES }, (_, i) => ({
            restaurantId: restaurant.id,
            number: i + 1,
            qrToken: randomToken(),
          })),
        );
      }

      const created = { restaurant, ownerId, ownerIsNew: !existing };
      await input.beforeCommit?.(created);
      return created;
    });

    // A new restaurant appears in platform admins' switchers, and the
    // restaurant cache may hold a "no such slug" answer from a live check.
    revalidateTag(TAGS.restaurant);
    invalidateSessions();

    return { ok: true, ...result };
  } catch (err) {
    // Two setups racing for one address: the unique index is the referee.
    if (isUniqueViolation(err)) {
      return { ok: false, field: 'slug', message: 'That address is taken. Try another.' };
    }
    throw err;
  }
}

function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === 'object'; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: string }).code === '23505') return true;
  }
  return false;
}
