import Link from 'next/link';
import { EmptyState } from '@/components/ui/empty';

export default function NotFound() {
  return (
    <EmptyState
      icon="search"
      title="Page not found"
      body="That link does not go anywhere. Scan the QR on your table again."
      action={
        <Link href="/" className="btn-primary">
          Back to the menu
        </Link>
      }
    />
  );
}
