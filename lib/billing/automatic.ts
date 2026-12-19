import {sql} from 'drizzle-orm';
import {db} from '@/db';
import {hash,merchant} from './kotak';
import {lifetimeSlot,prices} from './invoices';
import {settle} from './record';
import type {SignupInput} from '@/lib/validation';

export type Plan = keyof typeof prices;
type Subject = {restaurant:string} | {details:SignupInput;token:string};
export async function reserveAutomatic(subject:Subject,plan:Plan,database=db) {
  return database.transaction(async tx=>{
    await tx.execute(sql`SELECT pg_advisory_xact_lock(1999900)`);
    await tx.execute(sql`UPDATE regulr_invoices SET status='EXPIRED' WHERE status='PENDING'
      AND payment_id IS NULL AND created_at<=now()-interval '15 minutes'`);
    const [device]=(await tx.execute(sql`SELECT id FROM regulr_observers
      WHERE auto_on AND auto_seen>now()-interval '45 minutes' AND paired_at IS NOT NULL AND revoked_at IS NULL
      ORDER BY auto_seen DESC LIMIT 1`)).rows;
    if (!device) return {error:'The payment receiver is offline. Please try again later.'};
    let restaurant=null, onboarding=null;
    if ('restaurant' in subject) {
      restaurant=subject.restaurant;
      const [previous]=(await tx.execute(sql`SELECT * FROM regulr_invoices WHERE restaurant_id=${restaurant}
        AND (status IN ('PENDING','OBSERVED_SUCCESS','MANUAL_REVIEW') OR
        (plan='lifetime' AND status IN ('RECONCILED','VERIFIED'))) ORDER BY paid_at NULLS LAST LIMIT 1`)).rows;
      if (previous) {
        if(previous.status==='PENDING' && previous.auto_device===device.id && previous.plan===plan) return {invoice:previous};
        return {error:'Please check your existing payment before starting another.'};
      }
    } else {
      const [previous]=(await tx.execute(sql`SELECT i.*,o.access_hash FROM regulr_onboarding o
        JOIN regulr_invoices i ON i.onboarding_id=o.id WHERE o.email=${subject.details.email}
        AND i.status IN ('PENDING','OBSERVED_SUCCESS') LIMIT 1`)).rows;
      if(previous) {
        if(previous.status==='PENDING' && previous.auto_device===device.id && previous.access_hash===hash(subject.token) && previous.plan===plan) return {invoice:previous};
        return {error:'A checkout is already open. Return to the original tab or wait for it to expire.'};
      }
    }
    const slot=await lifetimeSlot(tx,plan);
    if (slot===undefined) return {error:'All 50 lifetime places are sold or reserved.'};
    const base=prices[plan];
    const [free]=(await tx.execute(sql`
      SELECT n FROM generate_series(${base}::int,${base-99}::int,-1) AS n
      WHERE NOT EXISTS(SELECT 1 FROM regulr_invoices WHERE amount_paise=n
        AND created_at>now()-interval '24 hours')
      ORDER BY n DESC LIMIT 1`)).rows;
    if(!free) return {error:'All available checkout totals are in use. Try again later.'};
    if ('details' in subject) {
      const [o]=(await tx.execute(sql`INSERT INTO regulr_onboarding(access_hash,email,details)
        VALUES(${hash(subject.token)},${subject.details.email},${JSON.stringify(subject.details)}::jsonb) RETURNING id`)).rows;
      onboarding=o.id;
    }
    const [invoice]=(await tx.execute(sql`INSERT INTO regulr_invoices
      (restaurant_id,onboarding_id,merchant_id,plan,amount_paise,lifetime_slot,auto_device)
      VALUES(${restaurant},${onboarding},${merchant},${plan},${free.n},${slot},${device.id}) RETURNING *`)).rows;
    return {invoice};
  });
}

export type AutoCredit={deviceId:string;digest:string;paise:number;sentAt:number};
export async function acceptCredit(e:AutoCredit,database=db) {
  return database.transaction(async tx=>{
    const [device]=(await tx.execute(sql`SELECT id FROM regulr_observers WHERE id=${e.deviceId}
      AND paired_at IS NOT NULL AND revoked_at IS NULL AND auto_on FOR SHARE`)).rows;
    if(!device) return null;
    const [proof]=(await tx.execute(sql`INSERT INTO regulr_proofs(device_id,digest,paise)
      VALUES(${e.deviceId},${e.digest},${e.paise}) ON CONFLICT DO NOTHING RETURNING digest`)).rows;
    if (!proof) {
      const [prior]=(await tx.execute(sql`SELECT invoice_id FROM regulr_proofs WHERE device_id=${e.deviceId}
        AND digest=${e.digest} AND paise=${e.paise}`)).rows;
      return {id:prior?.invoice_id};
    }
    const [i]=(await tx.execute(sql`SELECT * FROM regulr_invoices WHERE auto_device=${e.deviceId}
      AND merchant_id=${merchant} AND amount_paise=${e.paise} AND status='PENDING'
      AND created_at<=to_timestamp(${e.sentAt}::double precision/1000)
      AND created_at>now()-interval '15 minutes' FOR UPDATE`)).rows;
    if(!i) return {id:null};
    await tx.execute(sql`UPDATE regulr_proofs SET invoice_id=${i.id} WHERE device_id=${e.deviceId} AND digest=${e.digest}`);
    await tx.execute(sql`UPDATE regulr_invoices SET status='OBSERVED_SUCCESS',payment_id=id::text WHERE id=${i.id}`);
    if(i.restaurant_id) await settle(tx,String(i.restaurant_id),String(i.id),'VERIFIED');
    return {id:i.id};
  });
}
