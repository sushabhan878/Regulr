import {sql} from 'drizzle-orm';
import {db} from '@/db';
import {auditLog} from '@/db/schema';
import {sendSetupLink,recordSignup} from '@/lib/platform/signup-record';
import {provisionRestaurant} from '@/lib/platform/provision';
import {assignSlug} from '@/lib/platform/slug';
import {signupSchema} from '@/lib/validation';
import {settle} from './record';

export async function finishSignup(id:string) {
  const [row]=(await db.execute(sql`SELECT o.details FROM regulr_onboarding o
    JOIN regulr_invoices i ON i.onboarding_id=o.id
    WHERE i.id=${id} AND i.status='OBSERVED_SUCCESS' AND i.restaurant_id IS NULL`)).rows;
  if(!row) return;
  const data=signupSchema.parse(row.details);
  const email=data.email;
  for(let attempt=0;attempt<3;attempt++){
    const slug=await assignSlug(data.restaurantName,data.city);
      const result = await provisionRestaurant({
        name: data.restaurantName,
        slug,
        ownerEmail: email,
        ownerName: data.ownerName,
        phone: data.phone,
        city: data.city,
        // New restaurants start empty: the owner adds their own menu and tables.
        starter: false,
        beforeCommit: async ({ ownerIsNew, restaurant }, tx) => {
          if (!ownerIsNew) throw new Error('Owner already registered');
          const updated=await tx.execute(sql`UPDATE regulr_invoices SET restaurant_id=${restaurant.id}
            WHERE id=${id} AND restaurant_id IS NULL AND status='OBSERVED_SUCCESS' RETURNING onboarding_id`);
          if(!updated.rows.length) throw new Error('Already processed');
          await settle(tx,restaurant.id,id,'VERIFIED');
          await tx.execute(sql`UPDATE regulr_onboarding SET finished_at=now() WHERE id=${updated.rows[0].onboarding_id}`);
          await recordSignup(data, email, slug, 'converted', restaurant.id, tx);
          await tx.insert(auditLog).values({
            action: 'restaurant.create',
            restaurantId: restaurant.id,
            detail: { slug, source: 'signup' },
          });
        },
      });
      if (!result.ok) continue;

      const mail=await sendSetupLink({
        userId: result.ownerId, email, slug,
        ownerName: data.ownerName, restaurantName: result.restaurant.name,
      });
      if(mail.ok) await db.execute(sql`UPDATE regulr_onboarding SET mailed_at=now()
        WHERE id=(SELECT onboarding_id FROM regulr_invoices WHERE id=${id})`);
      return;
  }
  throw new Error('Could not provision paid signup');
}
