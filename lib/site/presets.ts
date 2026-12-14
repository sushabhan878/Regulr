/**
 * What each template looks like the moment it is picked.
 *
 * A template is a theme plus a lineup of sections filled with sample words and
 * photographs. The restaurant's real details - name, logo, menu, prices,
 * hours, address - are never copied in here: the renderer reads them live, so
 * they stay right when the menu or the profile changes. What IS written here
 * is the copy only the owner can write properly (their story, what they are
 * proud of, what guests say), as a good-looking first draft to edit.
 *
 * Pure: no server imports, so the builder can call `sectionDefaults` for its
 * Add section dialog.
 */
import { newId, SECTIONS, type Section, type SectionType, type SiteDoc, type Theme, type Tone } from './doc';
import { photo } from './stock';
import type { TemplateId } from './templates';

export type Basics = { name: string; tagline?: string | null; coverUrl?: string | null };

type Draft = { type: SectionType; variant: string; tone?: Tone; props: Record<string, unknown> };

type Preset = {
  theme: Theme;
  nav: string;
  footer: (b: Basics) => string;
  sections: (b: Basics) => Draft[];
};

// Each template opens on the photo it was designed around; the owner's own
// cover photo is first in the builder's photo picker, one click away.
const hero = (_b: Basics, fallback: string) => fallback;
const tagline = (b: Basics, fallback: string) => b.tagline?.trim() || fallback;

const PRESETS: Record<TemplateId, Preset> = {
  /* --------------------------------- Maison -------------------------------- */
  maison: {
    theme: {
      palette: { bg: '#100f0d', alt: '#1a1815', ink: '#f2ece3', muted: '#a89f92', accent: '#c9a96e' },
      fonts: 'elegant',
      radius: 'sharp',
      buttons: 'outline',
      headings: 'normal',
      motion: 'subtle',
    },
    nav: 'Reserve',
    footer: () => 'Dinner from Tuesday to Sunday. We keep a few tables for walk-ins every night.',
    sections: (b) => [
      {
        type: 'hero', variant: 'cover', props: {
          eyebrow: `Welcome to ${b.name}`,
          title: 'An evening worth dressing up for',
          text: tagline(b, 'Seasonal tasting menus, a quiet room and a wine list we are proud of.'),
          image: hero(b, photo('Warm evening room')),
          button: 'See the menu', button2: 'Book a table', link2: '',
        },
      },
      {
        type: 'story', variant: 'split', props: {
          eyebrow: 'Our kitchen',
          title: 'Cooked slowly, served with care',
          body: `${b.name} began with a simple idea: buy the best of the season, cook it with patience and serve it without fuss.\n\nEvery plate leaves the pass looking the way the chef meant it to - and every guest leaves wanting to come back.`,
          image: photo('Chef plating'),
          signature: 'The kitchen team',
        },
      },
      {
        type: 'stats', variant: 'row', tone: 'alt', props: {
          items: [
            { value: '12', label: 'Courses on the tasting menu' },
            { value: '140', label: 'Wines in the cellar' },
            { value: '4.9', label: 'Average guest rating' },
          ],
        },
      },
      {
        type: 'menu', variant: 'list', props: {
          eyebrow: 'Tonight',
          title: 'From the menu',
          text: 'A taste of what is on this evening. The full menu - and ordering from your table - is a tap away.',
          button: 'View the full menu', categories: 3, perCategory: 4,
        },
      },
      {
        type: 'gallery', variant: 'mosaic', props: {
          eyebrow: 'Inside', title: 'The room, the plates, the pour',
          images: [photo('Fine dining plate'), photo('Whisky pour'), photo('Seared salmon'), photo('Green dining room'), photo('Old fashioned'), photo('Sliced steak')],
        },
      },
      {
        type: 'reviews', variant: 'spotlight', props: {
          eyebrow: 'Guests', title: 'Kind words',
          items: [
            { quote: 'Every course was a small surprise. The service was warm without ever being in the way - easily the best meal we have had this year.', name: 'Ananya R.', detail: 'Anniversary dinner' },
            { quote: 'A beautiful room and a kitchen that clearly cares.', name: 'Rahul M.', detail: 'Google review' },
          ],
        },
      },
      {
        type: 'cta', variant: 'image', props: {
          eyebrow: 'Reservations', title: 'Keep an evening free for us',
          text: 'Tables for two to ten. For private dining, call us and we will plan it together.',
          button: 'Book a table', link: '', image: photo('A toast'),
        },
      },
      {
        type: 'visit', variant: 'split', props: {
          eyebrow: 'Visit', title: 'Find us', text: 'We are open for dinner most nights. Walk-ins are always welcome at the bar.',
          image: photo('Bar at night'), map: '',
        },
      },
    ],
  },

  /* -------------------------------- Saffron -------------------------------- */
  saffron: {
    theme: {
      palette: { bg: '#fbf5ec', alt: '#f4e6d3', ink: '#3a1d14', muted: '#7d5d4d', accent: '#b5461d' },
      fonts: 'classic',
      radius: 'soft',
      buttons: 'solid',
      headings: 'normal',
      motion: 'lively',
    },
    nav: 'Order now',
    footer: (b) => `Home-style cooking, made fresh every day at ${b.name}.`,
    sections: (b) => [
      {
        type: 'hero', variant: 'split', props: {
          eyebrow: 'Made fresh, every day',
          title: `Flavours worth coming home to`,
          text: tagline(b, 'Slow-cooked curries, smoky tandoor and biryani the way it should be - for dine-in, takeaway and delivery.'),
          image: hero(b, photo('Curries')), image2: photo('Paneer tikka'), image3: '',
          button: 'Order from the menu', button2: 'Call us', link2: '',
        },
      },
      {
        type: 'features', variant: 'minimal', tone: 'alt', props: {
          eyebrow: '', title: '', text: '',
          items: [
            { icon: 'flame', title: 'Fired in the tandoor', text: 'Breads and kebabs straight from the clay oven.' },
            { icon: 'leaf', title: 'Spices ground in-house', text: 'Whole spices, toasted and ground every morning.' },
            { icon: 'heart', title: 'Family recipes', text: 'Dishes we grew up eating, cooked the same way.' },
          ],
        },
      },
      {
        type: 'menu', variant: 'cards', props: {
          eyebrow: 'Our menu', title: 'Guest favourites',
          text: 'A few of the dishes people come back for. Prices are always up to date.',
          button: 'See the full menu', categories: 2, perCategory: 3,
        },
      },
      {
        type: 'story', variant: 'split', props: {
          eyebrow: 'Our story', title: 'A kitchen built on patience',
          body: `At ${b.name}, nothing is rushed. Gravies simmer for hours, marinades rest overnight and the biryani is sealed and slow-cooked on dum.\n\nIt is the kind of food that takes time to make and no time at all to finish.`,
          image: photo('Flame in the kitchen'), signature: '',
        },
      },
      { type: 'offers', variant: 'banner', props: { eyebrow: 'Offers', title: 'On the house this week' } },
      {
        type: 'gallery', variant: 'marquee', props: {
          eyebrow: 'From our kitchen', title: 'Straight off the pass',
          images: [photo('Biryani'), photo('Kebab skewers'), photo('Samosa'), photo('Butter chicken'), photo('Tandoori wings'), photo('Thali'), photo('Pav bhaji'), photo('Fish curry')],
        },
      },
      {
        type: 'reviews', variant: 'cards', tone: 'alt', props: {
          eyebrow: 'Reviews', title: 'Loved by the neighbourhood',
          items: [
            { quote: 'The best butter chicken in town, and the naan is always hot and fresh.', name: 'Priya S.', detail: 'Regular since 2021' },
            { quote: 'Generous portions, honest prices, and the biryani is outstanding.', name: 'Arjun K.', detail: 'Google review' },
            { quote: 'Feels like eating at a friend’s home. We order every Friday.', name: 'Meera & family', detail: 'Zomato' },
          ],
        },
      },
      {
        type: 'visit', variant: 'cards', props: {
          eyebrow: 'Visit', title: 'Come hungry', text: 'Dine in, take away, or order from your table with our QR menu.',
          image: '', map: '',
        },
      },
    ],
  },

  /* -------------------------------- Daybreak ------------------------------- */
  daybreak: {
    theme: {
      palette: { bg: '#fffaf5', alt: '#fcebe0', ink: '#3b2a22', muted: '#8a7266', accent: '#e0694a' },
      fonts: 'modern',
      radius: 'round',
      buttons: 'solid',
      headings: 'normal',
      motion: 'lively',
    },
    nav: 'Order ahead',
    footer: () => 'Good coffee, fresh bakes and slow mornings. See you soon.',
    sections: (b) => [
      {
        type: 'hero', variant: 'centered', props: {
          eyebrow: 'Coffee · Bakes · Brunch',
          title: 'Good mornings start here',
          text: tagline(b, 'Freshly roasted coffee, pastries out of the oven by eight and brunch served all day.'),
          image: hero(b, photo('Latte art')), image2: photo('French toast'), image3: photo('Croissants'),
          button: 'See the menu', button2: '', link2: '',
        },
      },
      {
        type: 'features', variant: 'cards', tone: 'alt', props: {
          eyebrow: 'Why people stay', title: 'Small things, done properly', text: '',
          items: [
            { icon: 'coffee', title: 'Roasted every week', text: 'Single-origin beans, roasted in small batches.' },
            { icon: 'spark', title: 'Baked this morning', text: 'Croissants, loaves and cakes made fresh daily.' },
            { icon: 'clock', title: 'Brunch all day', text: 'Because eggs on toast shouldn’t have a deadline.' },
          ],
        },
      },
      {
        type: 'menu', variant: 'cards', props: {
          eyebrow: 'Menu', title: 'Today’s favourites', text: '', button: 'Browse everything', categories: 2, perCategory: 3,
        },
      },
      {
        type: 'story', variant: 'reverse', props: {
          eyebrow: 'Hello', title: 'A corner of the neighbourhood',
          body: `${b.name} is a small place with big windows, a long table and a coffee machine that rarely rests.\n\nCome for a quick flat white or stay all afternoon with a book - either way, there is a seat with your name on it.`,
          image: photo('Window table'), signature: '',
        },
      },
      {
        type: 'gallery', variant: 'grid', props: {
          eyebrow: '@ourcafe', title: 'Fresh from the counter',
          images: [photo('Coffee cheers'), photo('Croissants'), photo('Raspberry cake'), photo('Avocado toast'), photo('Chocolate shake'), photo('Berry pots'), photo('Waffles and brunch'), photo('Tiramisu')],
        },
      },
      {
        type: 'reviews', variant: 'cards', tone: 'alt', props: {
          eyebrow: 'Kind words', title: 'Our regulars say it best',
          items: [
            { quote: 'The almond croissant alone is worth the trip. Lovely staff, lovely light.', name: 'Isha', detail: 'Weekend regular' },
            { quote: 'My favourite place to work from - great coffee and nobody rushes you.', name: 'Kabir', detail: 'Google review' },
            { quote: 'Brunch here is a little ritual for us. The French toast is perfect.', name: 'Neha & Sam', detail: 'Instagram' },
          ],
        },
      },
      {
        type: 'cta', variant: 'band', tone: 'accent', props: {
          eyebrow: '', title: 'Skip the queue', text: 'Order from your table or ahead of time with our online menu.',
          button: 'Order now', link: '', image: '',
        },
      },
      {
        type: 'visit', variant: 'split', props: {
          eyebrow: 'Find us', title: 'Pop in any time', text: '', image: photo('Café with plants'), map: '',
        },
      },
    ],
  },

  /* --------------------------------- Blaze --------------------------------- */
  blaze: {
    theme: {
      palette: { bg: '#0b0b0b', alt: '#171717', ink: '#fafafa', muted: '#a3a3a3', accent: '#ffd400' },
      fonts: 'bold',
      radius: 'sharp',
      buttons: 'solid',
      headings: 'upper',
      motion: 'lively',
    },
    nav: 'Order now',
    footer: () => 'Smashed, stacked and served hot. Open late.',
    sections: (b) => [
      {
        type: 'hero', variant: 'split', props: {
          eyebrow: 'Open late · Order online',
          title: 'Big flavour. No apologies.',
          text: tagline(b, 'Smash burgers, loaded fries and thick shakes, made to order and served fast.'),
          image: hero(b, photo('Classic burger')), image2: photo('Burger with fries'), image3: '',
          button: 'Order now', button2: 'See the menu', link2: '',
        },
      },
      {
        type: 'ticker', variant: 'ticker', props: {
          items: [{ text: 'Smash burgers' }, { text: 'Loaded fries' }, { text: 'Thick shakes' }, { text: 'Crispy chicken' }, { text: 'Open late' }],
        },
      },
      {
        type: 'menu', variant: 'cards', props: {
          eyebrow: 'The menu', title: 'Bestsellers', text: '', button: 'Full menu', categories: 2, perCategory: 3,
        },
      },
      {
        type: 'stats', variant: 'band', tone: 'alt', props: {
          items: [
            { value: '15', label: 'Minutes, door to door' },
            { value: '4.8', label: 'Stars on delivery apps' },
            { value: '2AM', label: 'Kitchen closes' },
          ],
        },
      },
      {
        type: 'gallery', variant: 'grid', props: {
          eyebrow: 'Feed', title: 'Hungry yet?',
          images: [photo('Two burgers'), photo('Crispy chicken'), photo('Bacon burger'), photo('Burger and fries'), photo('Street tacos'), photo('Chocolate shake'), photo('Cheeseburger'), photo('Fried chicken')],
        },
      },
      {
        type: 'reviews', variant: 'cards', props: {
          eyebrow: 'Reviews', title: 'Word on the street',
          items: [
            { quote: 'Crispy edges, juicy middle. This is how a smash burger should be.', name: 'Rohan', detail: 'Swiggy' },
            { quote: 'Late-night saviour. The loaded fries are dangerous.', name: 'Tanya', detail: 'Google review' },
            { quote: 'Fast, hot and always consistent. Our go-to.', name: 'The Bose brothers', detail: 'Zomato' },
          ],
        },
      },
      {
        type: 'cta', variant: 'band', tone: 'accent', props: {
          eyebrow: '', title: 'Hungry? Order now.', text: 'Order online for pickup, or scan the QR at your table.',
          button: 'Start your order', link: '', image: '',
        },
      },
      { type: 'visit', variant: 'cards', props: { eyebrow: 'Visit', title: 'Pull up', text: '', image: '', map: '' } },
    ],
  },

  /* --------------------------------- Coast --------------------------------- */
  coast: {
    theme: {
      palette: { bg: '#f7fafb', alt: '#e7f0f3', ink: '#0f2f3a', muted: '#55717b', accent: '#1d7a99' },
      fonts: 'editorial',
      radius: 'soft',
      buttons: 'solid',
      headings: 'normal',
      motion: 'subtle',
    },
    nav: 'Book a table',
    footer: () => 'Fresh from the boats, served with a view.',
    sections: (b) => [
      {
        type: 'hero', variant: 'cover', props: {
          eyebrow: `${b.name}`,
          title: 'The catch of the day, with a view',
          text: tagline(b, 'Seafood bought every morning, simple Mediterranean cooking and long lunches by the water.'),
          image: hero(b, photo('Terrace by the sea')),
          button: 'See the menu', button2: 'Book a table', link2: '',
        },
      },
      {
        type: 'story', variant: 'reverse', props: {
          eyebrow: 'Our story', title: 'Simple food, done well',
          body: 'We buy from the same fishermen every morning and decide the menu once the boats are in.\n\nOlive oil, lemon, fire and salt - good seafood does not need much more.',
          image: photo('Catch of the day'), signature: '',
        },
      },
      {
        type: 'features', variant: 'numbered', tone: 'alt', props: {
          eyebrow: 'What to expect', title: 'Three promises', text: '',
          items: [
            { icon: 'fish', title: 'Caught this morning', text: 'If it was not landed today, it is not on the menu.' },
            { icon: 'leaf', title: 'Cooked simply', text: 'Grilled, roasted or raw - we let the produce lead.' },
            { icon: 'wine', title: 'Wines to match', text: 'Crisp whites and rosés picked for the sea.' },
          ],
        },
      },
      {
        type: 'menu', variant: 'feature', props: {
          eyebrow: 'Menu', title: 'Today at the table', text: 'A few plates from today’s menu.', button: 'See the whole menu', categories: 3, perCategory: 3,
        },
      },
      {
        type: 'gallery', variant: 'mosaic', props: {
          eyebrow: 'Gallery', title: 'Long lunches',
          images: [photo('Paella'), photo('Prawn bowl'), photo('Salmon'), photo('Bruschetta'), photo('Mojito'), photo('Wine and vineyard')],
        },
      },
      {
        type: 'reviews', variant: 'spotlight', tone: 'alt', props: {
          eyebrow: 'Guests', title: 'What people say',
          items: [
            { quote: 'The freshest fish we have eaten in years, and a sunset we will not forget.', name: 'Karan & Diya', detail: 'Tripadvisor' },
            { quote: 'Perfect paella, perfect view.', name: 'Sofia', detail: 'Google review' },
          ],
        },
      },
      {
        type: 'visit', variant: 'split', props: {
          eyebrow: 'Visit', title: 'Come by the water', text: 'Lunch and dinner every day. Book ahead for sunset tables.',
          image: photo('Bright restaurant'), map: '',
        },
      },
    ],
  },

  /* --------------------------------- Terra --------------------------------- */
  terra: {
    theme: {
      palette: { bg: '#f4f1ea', alt: '#e9e4d8', ink: '#272a20', muted: '#6c6e60', accent: '#7c5a3a' },
      fonts: 'minimal',
      radius: 'soft',
      buttons: 'solid',
      headings: 'normal',
      motion: 'subtle',
    },
    nav: 'Reserve',
    footer: () => 'Seasonal food and natural wine. Grown nearby, cooked simply.',
    sections: (b) => [
      {
        type: 'hero', variant: 'split', props: {
          eyebrow: 'Seasonal kitchen & wine bar',
          title: 'Grown nearby. Cooked simply.',
          text: tagline(b, 'A short menu that changes with the season, vegetables from farms we know by name and wines worth lingering over.'),
          image: hero(b, photo('Breakfast bowls')), image2: '', image3: '',
          button: 'See the menu', button2: 'Reserve', link2: '',
        },
      },
      {
        type: 'features', variant: 'minimal', props: {
          eyebrow: '', title: '', text: '',
          items: [
            { icon: 'leaf', title: 'Seasonal', text: 'The menu follows what is growing.' },
            { icon: 'pin', title: 'Local', text: 'Most of it comes from within 100 km.' },
            { icon: 'wine', title: 'Natural wine', text: 'Small producers, low intervention.' },
          ],
        },
      },
      {
        type: 'story', variant: 'overlap', props: {
          eyebrow: 'About', title: 'Food that tastes of where it’s from',
          body: `${b.name} is a small kitchen with a simple rule: cook what is in season and treat it gently.\n\nWe work with a handful of growers and winemakers, and the menu changes whenever they tell us something good is ready.`,
          image: photo('Wine and vineyard'), signature: '',
        },
      },
      {
        type: 'menu', variant: 'list', tone: 'alt', props: {
          eyebrow: 'Menu', title: 'This week', text: '', button: 'Full menu', categories: 2, perCategory: 4,
        },
      },
      {
        type: 'gallery', variant: 'grid', props: {
          eyebrow: '', title: 'At the table',
          images: [photo('Salad'), photo('Veggie bowl'), photo('Grain bowl'), photo('Spread from above'), photo('Eggs and greens'), photo('Small plates'), photo('Salmon bowl'), photo('Pasta salad')],
        },
      },
      {
        type: 'cta', variant: 'image', props: {
          eyebrow: 'Evenings', title: 'Stay for another glass',
          text: 'Our wine bar is open late from Thursday to Saturday.',
          button: 'Reserve a table', link: '', image: photo('Glasses raised'),
        },
      },
      {
        type: 'visit', variant: 'split', props: {
          eyebrow: 'Visit', title: 'Find us', text: '', image: photo('Green dining room'), map: '',
        },
      },
    ],
  },
};

export function presetTheme(template: TemplateId): Theme {
  return structuredClone(PRESETS[template].theme);
}

/** A complete document for a template, ready for the builder. */
export function buildTemplateDoc(template: TemplateId, basics: Basics): SiteDoc {
  const preset = PRESETS[template];
  return {
    v: 1,
    template,
    theme: presetTheme(template),
    brand: { name: '', logo: '' },
    nav: { button: preset.nav },
    footer: { text: preset.footer(basics) },
    seo: { title: '', description: '' },
    sections: preset.sections(basics).map((d) => toSection(d)),
  };
}

const toSection = (d: Draft): Section => ({
  id: newId(),
  type: d.type,
  variant: d.variant,
  tone: d.tone ?? SECTIONS[d.type].tone,
  props: structuredClone(d.props),
});

/* ------------------------------ add a section ------------------------------ */

const GENERIC: Record<SectionType, Draft> = {
  hero: { type: 'hero', variant: 'split', props: { eyebrow: 'Welcome', title: 'A headline that says who you are', text: 'One or two sentences about the food and the feeling.', image: photo('Spread from above'), image2: '', image3: '', button: 'See the menu', button2: '', link2: '' } },
  story: { type: 'story', variant: 'split', props: { eyebrow: 'About', title: 'Our story', body: 'Tell people how it started, who cooks, and what makes the place yours.\n\nA couple of short paragraphs is plenty.', image: photo('Chef at work'), signature: '' } },
  features: { type: 'features', variant: 'cards', props: { eyebrow: '', title: 'Why people love us', text: '', items: [
    { icon: 'star', title: 'Something special', text: 'A short line about it.' },
    { icon: 'heart', title: 'Made with care', text: 'A short line about it.' },
    { icon: 'clock', title: 'Always fresh', text: 'A short line about it.' },
  ] } },
  menu: { type: 'menu', variant: 'list', props: { eyebrow: 'Menu', title: 'From the menu', text: '', button: 'See the full menu', categories: 2, perCategory: 4 } },
  gallery: { type: 'gallery', variant: 'grid', props: { eyebrow: '', title: 'Gallery', images: [photo('Sharing plates'), photo('A full table'), photo('Small plates'), photo('Friends at dinner')] } },
  reviews: { type: 'reviews', variant: 'cards', props: { eyebrow: '', title: 'What guests say', items: [
    { quote: 'A short quote from a happy guest.', name: 'Guest name', detail: 'Google review' },
    { quote: 'Another kind word about the food or the service.', name: 'Guest name', detail: 'Zomato' },
  ] } },
  stats: { type: 'stats', variant: 'row', props: { items: [{ value: '10+', label: 'Years cooking' }, { value: '50', label: 'Dishes on the menu' }, { value: '4.8', label: 'Guest rating' }] } },
  offers: { type: 'offers', variant: 'cards', props: { eyebrow: 'Offers', title: 'Current offers' } },
  cta: { type: 'cta', variant: 'band', props: { eyebrow: '', title: 'Ready to eat?', text: 'Order from your table or book ahead.', button: 'Order now', link: '', image: photo('A full table') } },
  visit: { type: 'visit', variant: 'split', props: { eyebrow: 'Visit', title: 'Find us', text: '', image: photo('Brasserie'), map: '' } },
  ticker: { type: 'ticker', variant: 'ticker', props: { items: [{ text: 'Fresh every day' }, { text: 'Dine in' }, { text: 'Takeaway' }, { text: 'Delivery' }] } },
};

/** A new section for the Add section dialog, in the given layout. */
export function sectionDefaults(type: SectionType, variant?: string, tone?: Tone): Section {
  const base = GENERIC[type];
  return toSection({ ...base, variant: variant ?? base.variant, tone: tone ?? undefined });
}
