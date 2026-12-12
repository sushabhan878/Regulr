import { CustomersTable } from '@/components/admin/customers-table';
import { PageTitle } from '@/components/admin/page-title';
import { adminPageContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function CustomersAdminPage() {
  const { restaurant } = await adminPageContext();
  return (
    <>
      <PageTitle
        title="Customers"
        subtitle="Every guest who verified a mobile number, with visits and spend"
      />
      <CustomersTable currency={restaurant.currency} />
    </>
  );
}
