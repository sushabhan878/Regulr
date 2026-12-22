export default function LoadingOffers() {
  return (
    <div role="status" aria-label="Loading offers" className="space-y-5 px-4 py-6">
      <h1 className="text-2xl font-bold tracking-tight">Offers</h1>
      {[0, 1, 2].map(i => (
        <div key={i} className="card space-y-3 p-5 motion-safe:animate-pulse">
          <div className="h-5 w-1/2 rounded-pill bg-surface-2" />
          <div className="h-3 w-3/4 rounded-pill bg-surface-2" />
          <div className="h-8 w-24 rounded-pill bg-accent-soft" />
        </div>
      ))}
    </div>
  );
}
