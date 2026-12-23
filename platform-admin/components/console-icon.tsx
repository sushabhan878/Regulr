const paths = {
  restaurants: 'M3 10l2-7h14l2 7a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM5 13v8h14v-8M10 21v-5h4v5',
  signups: 'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM19 7v6m-3-3h6',
  payments: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20M6 15h4',
  activity: 'M2 12h5l3-9 4 18 3-9h5',
  plus: 'M12 5v14M5 12h14',
  orders: 'M5 3h14v18l-4-2-3 2-3-2-4 2V3ZM9 8h6m-6 5h4',
  logout: 'M10 3H4v18h6m6-14 5 5-5 5M9 12h12',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M5 5l14 14M5 19 19 5',
};

export type ConsoleIconName = keyof typeof paths;

export function ConsoleIcon({ name }: { name: ConsoleIconName }) {
  return (
    <svg aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d={paths[name]} />
    </svg>
  );
}
