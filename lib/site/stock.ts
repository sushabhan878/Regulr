/**
 * Free photographs an owner can use before they have their own.
 *
 * All from Unsplash, which the CSP and lib/safe-url.ts already allow, and all
 * free to use commercially under the Unsplash licence. The templates' sample
 * pictures come from this list, and the builder's image picker offers it as
 * "Free photos". Each one was chosen by looking at it, and grouped by what it
 * actually shows.
 */

export type StockCategory = 'Interiors' | 'People' | 'Indian' | 'Grill' | 'Burgers' | 'Italian' | 'Seafood' | 'Café' | 'Healthy' | 'Drinks' | 'Desserts';

export type StockPhoto = { id: string; label: string; cat: StockCategory };

export const STOCK: StockPhoto[] = [
  { id: '1517248135467-4c7edcad34c4', label: 'Modern dining room', cat: 'Interiors' },
  { id: '1555396273-367ea4eb4db5', label: 'Bright restaurant', cat: 'Interiors' },
  { id: '1552566626-52f8b828add9', label: 'Brasserie', cat: 'Interiors' },
  { id: '1559339352-11d035aa65de', label: 'Terrace by the sea', cat: 'Interiors' },
  { id: '1590846406792-0adc7f938f1d', label: 'Warm evening room', cat: 'Interiors' },
  { id: '1537047902294-62a40c20a6ae', label: 'Green dining room', cat: 'Interiors' },
  { id: '1514933651103-005eec06c04b', label: 'Bar counter', cat: 'Interiors' },
  { id: '1572116469696-31de0f17cc34', label: 'Bar at night', cat: 'Interiors' },
  { id: '1543007630-9710e4a00a20', label: 'Lit-up bar', cat: 'Interiors' },
  { id: '1481833761820-0509d3217039', label: 'Neon bar', cat: 'Interiors' },
  { id: '1554118811-1e0d58224f24', label: 'Café with plants', cat: 'Interiors' },
  { id: '1501339847302-ac426a4a7cbb', label: 'Café sign', cat: 'Interiors' },
  { id: '1445116572660-236099ec97a0', label: 'Window table', cat: 'Interiors' },
  { id: '1521017432531-fbd92d768814', label: 'Café interior', cat: 'Interiors' },
  { id: '1559925393-8be0ec4767c8', label: 'Street café', cat: 'Interiors' },
  { id: '1559329007-40df8a9345d8', label: 'Dining room from above', cat: 'Interiors' },

  { id: '1414235077428-338989a2e8c0', label: 'Fine dining plate', cat: 'People' },
  { id: '1551218808-94e220e084d2', label: 'Chef at work', cat: 'People' },
  { id: '1577219491135-ce391730fb2c', label: 'Chef plating', cat: 'People' },
  { id: '1600565193348-f74bd3c7ccdf', label: 'Flame in the kitchen', cat: 'People' },
  { id: '1592861956120-e524fc739696', label: 'Friends at dinner', cat: 'People' },
  { id: '1528605248644-14dd04022da1', label: 'A full table', cat: 'People' },
  { id: '1466978913421-dad2ebd01d17', label: 'Sharing plates', cat: 'People' },
  { id: '1510812431401-41d2bd2722f3', label: 'A toast', cat: 'People' },
  { id: '1519671482749-fd09be7ccebf', label: 'Glasses raised', cat: 'People' },

  { id: '1585937421612-70a008356fbe', label: 'Curries', cat: 'Indian' },
  { id: '1603894584373-5ac82b2ae398', label: 'Butter chicken', cat: 'Indian' },
  { id: '1563379091339-03b21ab4a4f8', label: 'Biryani', cat: 'Indian' },
  { id: '1567188040759-fb8a883dc6d8', label: 'Paneer tikka', cat: 'Indian' },
  { id: '1565557623262-b51c2513a641', label: 'Curry and naan', cat: 'Indian' },
  { id: '1601050690597-df0568f70950', label: 'Samosa', cat: 'Indian' },
  { id: '1631515243349-e0cb75fb8d3a', label: 'Chicken biryani', cat: 'Indian' },
  { id: '1596797038530-2c107229654b', label: 'Curry pot', cat: 'Indian' },
  { id: '1546833999-b9f581a1996d', label: 'Thali', cat: 'Indian' },
  { id: '1588166524941-3bf61a9c41db', label: 'Paneer curry', cat: 'Indian' },
  { id: '1589302168068-964664d93dc0', label: 'Biryani platter', cat: 'Indian' },
  { id: '1599487488170-d11ec9c172f0', label: 'Kebab skewers', cat: 'Indian' },
  { id: '1600555379765-f82335a7b1b0', label: 'Tandoori wings', cat: 'Indian' },
  { id: '1606491956689-2ea866880c84', label: 'Pav bhaji', cat: 'Indian' },
  { id: '1574484284002-952d92456975', label: 'Fish curry', cat: 'Indian' },

  { id: '1600891964092-4316c288032e', label: 'Steak frites', cat: 'Grill' },
  { id: '1544025162-d76694265947', label: 'Ribs', cat: 'Grill' },
  { id: '1529692236671-f1f6cf9683ba', label: 'Steak', cat: 'Grill' },
  { id: '1555939594-58d7cb561ad1', label: 'Mixed grill', cat: 'Grill' },
  { id: '1558030006-450675393462', label: 'Sliced steak', cat: 'Grill' },
  { id: '1606728035253-49e8a23146de', label: 'Roast chicken', cat: 'Grill' },

  { id: '1568901346375-23c9450c58cd', label: 'Cheeseburger', cat: 'Burgers' },
  { id: '1550547660-d9450f859349', label: 'Two burgers', cat: 'Burgers' },
  { id: '1561758033-d89a9ad46330', label: 'Burger and fries', cat: 'Burgers' },
  { id: '1571091718767-18b5b1457add', label: 'Classic burger', cat: 'Burgers' },
  { id: '1586190848861-99aa4a171e90', label: 'Bacon burger', cat: 'Burgers' },
  { id: '1594212699903-ec8a3eca50f5', label: 'Burger with fries', cat: 'Burgers' },
  { id: '1530554764233-e79e16c91d08', label: 'Burger stack', cat: 'Burgers' },
  { id: '1626082927389-6cd097cdc6ec', label: 'Fried chicken', cat: 'Burgers' },
  { id: '1569058242253-92a9c755a0ec', label: 'Crispy chicken', cat: 'Burgers' },
  { id: '1565299585323-38d6b0865b47', label: 'Tacos', cat: 'Burgers' },
  { id: '1551504734-5ee1c4a1479b', label: 'Street tacos', cat: 'Burgers' },

  { id: '1565299624946-b28f40a0ae38', label: 'Pizza', cat: 'Italian' },
  { id: '1513104890138-7c749659a591', label: 'Cheese pizza', cat: 'Italian' },
  { id: '1574071318508-1cdbab80d002', label: 'Margherita', cat: 'Italian' },
  { id: '1601924582970-9238bcb495d9', label: 'Pepperoni slice', cat: 'Italian' },
  { id: '1473093295043-cdd812d0e601', label: 'Pasta salad', cat: 'Italian' },
  { id: '1551183053-bf91a1d81141', label: 'Tagliatelle', cat: 'Italian' },
  { id: '1621996346565-e3dbc646d9a9', label: 'Penne', cat: 'Italian' },
  { id: '1611270629569-8b357cb88da9', label: 'Pappardelle', cat: 'Italian' },
  { id: '1600803907087-f56d462fd26b', label: 'Spaghetti', cat: 'Italian' },

  { id: '1559847844-5315695dadae', label: 'Prawn bowl', cat: 'Seafood' },
  { id: '1615141982883-c7ad0e69fd62', label: 'Catch of the day', cat: 'Seafood' },
  { id: '1534080564583-6be75777b70a', label: 'Paella', cat: 'Seafood' },
  { id: '1467003909585-2f8a72700288', label: 'Salmon', cat: 'Seafood' },
  { id: '1519708227418-c8fd9a32b7a2', label: 'Seared salmon', cat: 'Seafood' },
  { id: '1579871494447-9811cf80d66c', label: 'Sushi rolls', cat: 'Seafood' },
  { id: '1553621042-f6e147245754', label: 'Sushi platter', cat: 'Seafood' },
  { id: '1625938145744-e380515399bf', label: 'Bruschetta', cat: 'Seafood' },

  { id: '1495474472287-4d71bcdd2085', label: 'Coffee cheers', cat: 'Café' },
  { id: '1509042239860-f550ce710b93', label: 'Latte art', cat: 'Café' },
  { id: '1509440159596-0249088772ff', label: 'Fresh bread', cat: 'Café' },
  { id: '1555507036-ab1f4038808a', label: 'Croissants', cat: 'Café' },
  { id: '1533089860892-a7c6f0a88666', label: 'Eggs on toast', cat: 'Café' },
  { id: '1525351484163-7529414344d8', label: 'Avocado toast', cat: 'Café' },
  { id: '1484723091739-30a097e8f929', label: 'French toast', cat: 'Café' },
  { id: '1424847651672-bf20a4b0982b', label: 'Brunch table', cat: 'Café' },
  { id: '1504754524776-8f4f37790ca0', label: 'Waffles and brunch', cat: 'Café' },

  { id: '1504674900247-0877df9cc836', label: 'Spread from above', cat: 'Healthy' },
  { id: '1546069901-ba9599a7e63c', label: 'Salmon bowl', cat: 'Healthy' },
  { id: '1540189549336-e6e99c3679fe', label: 'Salad', cat: 'Healthy' },
  { id: '1512621776951-a57141f2eefd', label: 'Veggie bowl', cat: 'Healthy' },
  { id: '1490645935967-10de6ba17061', label: 'Breakfast bowls', cat: 'Healthy' },
  { id: '1547592180-85f173990554', label: 'Grain bowl', cat: 'Healthy' },
  { id: '1482049016688-2d3e1b311543', label: 'Eggs and greens', cat: 'Healthy' },
  { id: '1498654896293-37aacf113fd9', label: 'Small plates', cat: 'Healthy' },

  { id: '1470337458703-46ad1756a187', label: 'Whisky pour', cat: 'Drinks' },
  { id: '1551024709-8f23befc6f87', label: 'Cocktail trio', cat: 'Drinks' },
  { id: '1497534446932-c925b458314e', label: 'Berry coolers', cat: 'Drinks' },
  { id: '1514362545857-3bc16c4c7d1b', label: 'Old fashioned', cat: 'Drinks' },
  { id: '1536935338788-846bb9981813', label: 'Berry cocktail', cat: 'Drinks' },
  { id: '1513558161293-cdaf765ed2fd', label: 'Mojito', cat: 'Drinks' },
  { id: '1506377247377-2a5b3b417ebb', label: 'Wine and vineyard', cat: 'Drinks' },
  { id: '1525268323446-0505b6fe7778', label: 'Bottles at dusk', cat: 'Drinks' },

  { id: '1486427944299-d1955d23e34d', label: 'Cupcakes', cat: 'Desserts' },
  { id: '1488477181946-6428a0291777', label: 'Berry pots', cat: 'Desserts' },
  { id: '1563805042-7684c019e1cb', label: 'Chocolate shake', cat: 'Desserts' },
  { id: '1578985545062-69928b1d9587', label: 'Chocolate cake', cat: 'Desserts' },
  { id: '1565958011703-44f9829ba187', label: 'Raspberry cake', cat: 'Desserts' },
  { id: '1571877227200-a0d98ea607e9', label: 'Tiramisu', cat: 'Desserts' },
];

export const STOCK_CATEGORIES = Array.from(new Set(STOCK.map((p) => p.cat)));

/** The address of a stock photo at a given width. */
export const stock = (id: string, width = 1600) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${width}&q=75`;

/** Look a stock photo up by its label, for the presets. Fails loudly at build. */
export function photo(label: string): string {
  const found = STOCK.find((p) => p.label === label);
  if (!found) throw new Error(`No stock photo labelled "${label}"`);
  return stock(found.id);
}
