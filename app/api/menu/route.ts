import { handler, notFound, ok } from '@/lib/api';
import { getMenu } from '@/lib/data/menu';
import { getRestaurant } from '@/lib/data/restaurant';

export const GET = handler(async () => {
  const r = await getRestaurant();
  if (!r) return notFound('No restaurant configured.');
  const menu = await getMenu(r.id);
  return ok({
    currency: r.currency,
    categories: menu.map((c) => ({
      id: c.id,
      name: c.name,
      items: c.items.map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        price: i.price,
        imageUrl: i.imageUrl,
        isVeg: i.isVeg,
        tags: i.tags,
        isAvailable: i.isAvailable,
      })),
    })),
  });
});
