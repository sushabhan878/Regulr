import { redirect } from 'next/navigation';
import { CustomersTable } from '@/components/admin/customers-table';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext, canEdit } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function CustomersAdminPage() {
  const { restaurant, session } = await adminPageContext();
  if (!canEdit(session)) redirect('/admin/orders');
  return (
    <>
      <PageTitle
        title="Customers"
        subtitle="Every verified guest, with their mobile, email, visits and spend"
      />
      <CustomersTable currency={restaurant.currency} />
    </>
  );
}
