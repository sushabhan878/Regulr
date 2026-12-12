/**
 * Seeds one demo restaurant: profile, 8 tables, 6 categories, 30 menu items,
 * 5 offers, 3 spin prizes and a handful of customers with order history.
 *
 *   npm run db:seed
 */
import 'dotenv/config';
import { randomToken } from '../lib/admin/tokens';
import { eq } from 'drizzle-orm';
import { createClient } from './driver';
import * as s from './schema';
import type { GamesConfig, OpeningHours } from './schema';

const SLUG = process.env.RESTAURANT_SLUG || 'demo';
const rupees = (n: number) => Math.round(n * 100);

const hours: OpeningHours = {
  mon: { open: '11:00', close: '23:00', closed: false },
  tue: { open: '11:00', close: '23:00', closed: false },
  wed: { open: '11:00', close: '23:00', closed: false },
  thu: { open: '11:00', close: '23:00', closed: false },
  fri: { open: '11:00', close: '23:30', closed: false },
  sat: { open: '10:00', close: '23:30', closed: false },
  sun: { open: '10:00', close: '23:00', closed: false },
};

const img = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&q=70`;

const MENU: Record<
  string,
  { name: string; desc: string; price: number; veg: boolean; tags: string[]; img?: string }[]
> = {
  Starters: [
    { name: 'Paneer Tikka', desc: 'Char-grilled cottage cheese, mint chutney, pickled onion', price: 289, veg: true, tags: ['Bestseller'], img: img('1567188040759-fb8a883dc6d8') },
    { name: 'Crispy Corn Chaat', desc: 'Sweet corn tossed with chaat masala, lime and coriander', price: 199, veg: true, tags: [] },
    { name: 'Chicken 65', desc: 'Andhra-style fried chicken, curry leaf and dried chilli', price: 329, veg: false, tags: ['Spicy', 'Bestseller'], img: img('1626082927389-6cd097cdc6ec') },
    { name: 'Mutton Seekh Kebab', desc: 'Minced mutton skewers from the charcoal grill', price: 379, veg: false, tags: [] },
    { name: 'Hara Bhara Kebab', desc: 'Spinach, pea and potato patties, pan seared', price: 239, veg: true, tags: [] },
  ],
  'Main Course': [
    { name: 'Dal Makhani', desc: 'Black lentils simmered overnight with butter and cream', price: 299, veg: true, tags: ['Bestseller'], img: img('1585937421612-70a008356fbe') },
    { name: 'Paneer Butter Masala', desc: 'Tomato-cashew gravy, mild and rich', price: 339, veg: true, tags: [] },
    { name: 'Butter Chicken', desc: 'Tandoori chicken in a silky tomato-butter gravy', price: 419, veg: false, tags: ['Bestseller'], img: img('1603894584373-5ac82b2ae398') },
    { name: 'Mutton Rogan Josh', desc: 'Slow-cooked Kashmiri mutton curry', price: 489, veg: false, tags: [] },
    { name: 'Kadai Vegetable', desc: 'Mixed vegetables, bell pepper, freshly ground kadai masala', price: 289, veg: true, tags: [] },
    { name: 'Palak Paneer', desc: 'Cottage cheese in a spinach and garlic gravy', price: 319, veg: true, tags: [] },
  ],
  'Biryani & Rice': [
    { name: 'Hyderabadi Chicken Biryani', desc: 'Dum-cooked long grain rice, raita and salan', price: 399, veg: false, tags: ['Bestseller', 'Spicy'], img: img('1563379091339-03b21ab4a4f8') },
    { name: 'Veg Dum Biryani', desc: 'Seasonal vegetables, saffron, fried onion', price: 329, veg: true, tags: [] },
    { name: 'Mutton Biryani', desc: 'Kacchi-style with tender mutton on the bone', price: 479, veg: false, tags: [] },
    { name: 'Jeera Rice', desc: 'Basmati tempered with cumin and ghee', price: 179, veg: true, tags: [] },
  ],
  Breads: [
    { name: 'Butter Naan', desc: 'Tandoor-baked, brushed with white butter', price: 69, veg: true, tags: [] },
    { name: 'Laccha Paratha', desc: 'Flaky layered whole wheat paratha', price: 79, veg: true, tags: [] },
    { name: 'Garlic Kulcha', desc: 'Stuffed with garlic and coriander', price: 89, veg: true, tags: ['Bestseller'] },
    { name: 'Tandoori Roti', desc: 'Plain whole wheat roti from the tandoor', price: 39, veg: true, tags: [] },
  ],
  Desserts: [
    { name: 'Gulab Jamun', desc: 'Two warm jamuns in cardamom syrup', price: 139, veg: true, tags: [] },
    { name: 'Rasmalai', desc: 'Chilled cottage cheese discs in saffron milk', price: 159, veg: true, tags: ['Bestseller'] },
    { name: 'Gajar Halwa', desc: 'Slow-cooked carrot halwa with khoya', price: 149, veg: true, tags: [] },
    { name: 'Chocolate Brownie Sizzler', desc: 'Warm brownie, vanilla ice cream, hot chocolate', price: 229, veg: true, tags: [] },
  ],
  Beverages: [
    { name: 'Masala Chai', desc: 'Strong brew with ginger and cardamom', price: 69, veg: true, tags: [] },
    { name: 'Sweet Lassi', desc: 'Thick curd blended with sugar and a pinch of salt', price: 109, veg: true, tags: [] },
    { name: 'Fresh Lime Soda', desc: 'Sweet, salted or mixed', price: 89, veg: true, tags: [] },
    { name: 'Cold Coffee', desc: 'Blended with ice cream and chocolate', price: 169, veg: true, tags: ['Bestseller'] },
    { name: 'Virgin Mojito', desc: 'Mint, lime, soda and crushed ice', price: 149, veg: true, tags: [] },
    { name: 'Bottled Water', desc: '1 litre packaged drinking water', price: 29, veg: true, tags: [] },
  ],
};

async function main() {
  const { db, close } = createClient();

  console.log(`Seeding restaurant "${SLUG}"...`);

  // --- restaurant (idempotent) -------------------------------------------
  const existing = await db.query.restaurants.findFirst({
    where: eq(s.restaurants.slug, SLUG),
  });
  if (existing) {
    console.log('Restaurant already exists - wiping its content first.');
    await db.delete(s.restaurants).where(eq(s.restaurants.id, existing.id));
  }

  const gamesConfig: GamesConfig = {
    enabled: ['memory', '2048', 'tictactoe', 'snake', 'stack', 'scramble'],
    spin: {
      enabled: true,
      cooldownHours: 24,
      prizes: [
        { label: '10% off', weight: 30, offerId: null },
        { label: 'Free Gulab Jamun', weight: 15, offerId: null },
        { label: '₹50 off', weight: 25, offerId: null },
        { label: 'Better luck next time', weight: 30, offerId: null },
      ],
    },
  };

  const [restaurant] = await db
    .insert(s.restaurants)
    .values({
      slug: SLUG,
      name: 'Spice Route Kitchen',
      tagline: 'North Indian comfort food, done properly',
      phone: '+91 98765 43210',
      email: 'hello@spiceroute.example',
      address: '14 Park Street, Kolkata 700016',
      hours,
      social: {
        instagram: 'https://instagram.com/example',
        whatsapp: 'https://wa.me/919876543210',
      },
      currency: 'INR',
      taxPercent: 5,
      theme: 'classic_warm',
      coverUrl: img('1517248135467-4c7edcad34c4'),
      gamesConfig,
    })
    .returning();

  // --- tables -------------------------------------------------------------
  await db.insert(s.diningTables).values(
    Array.from({ length: 8 }, (_, i) => ({
      restaurantId: restaurant.id,
      number: i + 1,
      label: i < 6 ? `Table ${i + 1}` : `Terrace ${i - 5}`,
      // The same generator the app uses, so a seeded table and one an owner
      // adds later are indistinguishable. Unique per table; the database
      // enforces that with tables_qr_token_key.
      qrToken: randomToken(),
    })),
  );

  // --- menu ---------------------------------------------------------------
  let catOrder = 0;
  let totalItems = 0;
  for (const [catName, items] of Object.entries(MENU)) {
    const [cat] = await db
      .insert(s.categories)
      .values({
        restaurantId: restaurant.id,
        name: catName,
        sortOrder: catOrder++,
      })
      .returning();

    await db.insert(s.menuItems).values(
      items.map((it, idx) => ({
        restaurantId: restaurant.id,
        categoryId: cat.id,
        name: it.name,
        description: it.desc,
        price: rupees(it.price),
        isVeg: it.veg,
        tags: it.tags,
        imageUrl: it.img ?? null,
        sortOrder: idx,
      })),
    );
    totalItems += items.length;
  }

  const gulab = await db.query.menuItems.findFirst({
    where: eq(s.menuItems.name, 'Gulab Jamun'),
  });

  // --- offers -------------------------------------------------------------
  const now = new Date();
  const in90Days = new Date(now.getTime() + 90 * 864e5);

  const offerRows = await db
    .insert(s.offers)
    .values([
      {
        restaurantId: restaurant.id,
        title: '20% off your first order',
        description: 'New here? Your first table order gets 20% off, up to no limit.',
        type: 'percent' as const,
        value: 20,
        code: 'FIRST20',
        minOrder: rupees(300),
        audience: 'new' as const,
        startsAt: now,
        endsAt: in90Days,
        perCustomerLimit: 1,
      },
      {
        restaurantId: restaurant.id,
        title: 'Happy Birthday! 25% off',
        description: 'Valid for the whole week of your birthday. Tell us and we will sing.',
        type: 'percent' as const,
        value: 25,
        code: null,
        minOrder: rupees(500),
        audience: 'birthday' as const,
        perCustomerLimit: 1,
      },
      {
        restaurantId: restaurant.id,
        title: '₹100 off for coming back',
        description: 'A thank you for your second visit onwards. Min order ₹700.',
        type: 'flat' as const,
        value: rupees(100),
        code: 'WELCOMEBACK',
        minOrder: rupees(700),
        audience: 'returning' as const,
        perCustomerLimit: 3,
      },
      {
        restaurantId: restaurant.id,
        title: 'We miss you - ₹150 off',
        description: 'It has been a while. Here is ₹150 off your next order.',
        type: 'flat' as const,
        value: rupees(150),
        code: null,
        minOrder: rupees(800),
        audience: 'win_back' as const,
        perCustomerLimit: 1,
      },
      {
        restaurantId: restaurant.id,
        title: 'Free dessert over ₹1200',
        description: 'A complimentary Gulab Jamun with orders above ₹1200.',
        type: 'free_item' as const,
        value: 0,
        freeItemId: gulab?.id ?? null,
        code: 'SWEETEND',
        minOrder: rupees(1200),
        audience: 'all' as const,
        perCustomerLimit: 0,
      },
      // Spin-to-win prizes - hidden from the Offers tab.
      {
        restaurantId: restaurant.id,
        title: 'Spin prize: 10% off',
        description: 'Won on the wheel. Valid for 7 days.',
        type: 'percent' as const,
        value: 10,
        code: 'SPIN10',
        audience: 'all' as const,
        isPrize: true,
        perCustomerLimit: 1,
      },
      {
        restaurantId: restaurant.id,
        title: 'Spin prize: ₹50 off',
        description: 'Won on the wheel. Valid for 7 days.',
        type: 'flat' as const,
        value: rupees(50),
        code: 'SPIN50',
        audience: 'all' as const,
        isPrize: true,
        perCustomerLimit: 1,
      },
      {
        restaurantId: restaurant.id,
        title: 'Spin prize: Free Gulab Jamun',
        description: 'Won on the wheel. Valid for 7 days.',
        type: 'free_item' as const,
        value: 0,
        freeItemId: gulab?.id ?? null,
        code: 'SPINSWEET',
        audience: 'all' as const,
        isPrize: true,
        perCustomerLimit: 1,
      },
    ])
    .returning();

  // Wire the spin prizes to the real offers.
  const prize = (code: string) => offerRows.find((o) => o.code === code)?.id ?? null;
  gamesConfig.spin.prizes = [
    { label: '10% off', weight: 30, offerId: prize('SPIN10') },
    { label: 'Free Gulab Jamun', weight: 15, offerId: prize('SPINSWEET') },
    { label: '₹50 off', weight: 25, offerId: prize('SPIN50') },
    { label: 'Better luck next time', weight: 30, offerId: null },
  ];
  await db
    .update(s.restaurants)
    .set({ gamesConfig })
    .where(eq(s.restaurants.id, restaurant.id));

  // --- customers + a little history --------------------------------------
  const thisMonth = now.getMonth() + 1;
  const bday = (m: number, d: number) =>
    `199${(d % 9) + 1}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const customerRows = await db
    .insert(s.customers)
    .values([
      {
        restaurantId: restaurant.id,
        name: 'Ananya Sharma',
        mobile: '919830012345',
        dob: bday(thisMonth, 12),
        mobileVerifiedAt: now,
        visitCount: 4,
        totalSpent: rupees(4820),
        lastVisitAt: new Date(now.getTime() - 6 * 864e5),
      },
      {
        restaurantId: restaurant.id,
        name: 'Rahul Verma',
        mobile: '919830098765',
        dob: bday(((thisMonth + 3) % 12) + 1, 3),
        mobileVerifiedAt: now,
        visitCount: 1,
        totalSpent: rupees(760),
        lastVisitAt: new Date(now.getTime() - 70 * 864e5),
      },
      {
        restaurantId: restaurant.id,
        name: 'Meera Iyer',
        mobile: '919830055512',
        dob: bday(thisMonth, 24),
        mobileVerifiedAt: now,
        visitCount: 9,
        totalSpent: rupees(11240),
        lastVisitAt: new Date(now.getTime() - 2 * 864e5),
      },
    ])
    .returning();

  const allTables = await db.query.diningTables.findMany();
  const someItems = await db.query.menuItems.findMany({ limit: 6 });

  let n = 0;
  for (const c of customerRows) {
    const picked = someItems.slice(n % 3, (n % 3) + 3);
    const subtotal = picked.reduce((sum, it) => sum + it.price, 0);
    const tax = Math.round((subtotal * restaurant.taxPercent) / 100);
    const [order] = await db
      .insert(s.orders)
      .values({
        restaurantId: restaurant.id,
        orderNumber: `SEED-${String(++n).padStart(3, '0')}`,
        tableId: allTables[n % allTables.length].id,
        customerId: c.id,
        status: n === 1 ? 'new' : n === 2 ? 'preparing' : 'served',
        subtotal,
        discount: 0,
        tax,
        total: subtotal + tax,
        createdAt: new Date(now.getTime() - n * 36e5),
      })
      .returning();

    await db.insert(s.orderItems).values(
      picked.map((it) => ({
        restaurantId: restaurant.id,
        orderId: order.id,
        menuItemId: it.id,
        nameSnapshot: it.name,
        priceSnapshot: it.price,
        quantity: 1,
      })),
    );
  }

  console.log('Seed complete:');
  console.log(`  restaurant  ${restaurant.name} (${restaurant.slug})`);
  console.log(`  tables      8`);
  console.log(`  categories  ${Object.keys(MENU).length}`);
  console.log(`  menu items  ${totalItems}`);
  console.log(`  offers      ${offerRows.length} (3 are spin prizes)`);
  console.log(`  customers   ${customerRows.length} with ${n} orders`);
  console.log('');
  console.log(`  Open http://localhost:3000 and /admin to log in.`);

  await close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
