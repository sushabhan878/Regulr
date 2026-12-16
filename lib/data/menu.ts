import { unstable_cache } from 'next/cache';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { db } from '@/db';
import { categories, menuItems, type Category, type MenuItem } from '@/db/schema';
import { TAGS } from '@/lib/cache';

export type MenuCategory = Category & { items: MenuItem[] };

const load = unstable_cache(
  async (restaurantId: string): Promise<MenuCategory[]> => {
    const cats = await db
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.restaurantId, restaurantId),
          eq(categories.isActive, true),
        ),
      )
      .orderBy(asc(categories.sortOrder), asc(categories.name));

    const items = await db
      .select()
      .from(menuItems)
      .where(eq(menuItems.restaurantId, restaurantId))
      .orderBy(asc(menuItems.sortOrder), asc(menuItems.name));

    return cats.map((c) => ({
      ...c,
      items: items.filter((i) => i.categoryId === c.id),
    }));
  },
  ['menu'],
  { tags: [TAGS.menu], revalidate: 300 },
);

/**
 * Public menu: active categories, every item (availability is shown in the UI
 * rather than hiding the dish).
 *
 * Safe to cache: nothing downstream reads the `createdAt` / `updatedAt` columns
 * as Date objects, so Next's serialisation of the cache entry cannot bite.
 */
export const getMenu = (restaurantId: string) => load(restaurantId);

/** Flat id -> item map, for cart pricing. */
export async function getMenuItemsByIds(restaurantId: string, ids: string[]) {
  if (ids.length === 0) return new Map<string, MenuItem>();
  const rows = await db
    .select({ item: menuItems })
    .from(menuItems)
    .innerJoin(categories, and(
      eq(categories.id, menuItems.categoryId),
      eq(categories.restaurantId, restaurantId),
      eq(categories.isActive, true),
    ))
    .where(
      and(eq(menuItems.restaurantId, restaurantId), inArray(menuItems.id, ids)),
    );
  return new Map(rows.map(({ item }) => [item.id, item]));
}

/**
 * Every dish's id and name, for the dashboard's pickers (an offer's free
 * item). Cached under the menu tag, which every dish write already
 * invalidates, so opening the Offers screen costs a cache read rather than a
 * trip to the database.
 */
export const getMenuItemNames = unstable_cache(
  async (restaurantId: string): Promise<{ id: string; name: string }[]> =>
    db
      .select({ id: menuItems.id, name: menuItems.name })
      .from(menuItems)
      .where(eq(menuItems.restaurantId, restaurantId))
      .orderBy(asc(menuItems.name)),
  ['menu-item-names'],
  { tags: [TAGS.menu], revalidate: 300 },
);
