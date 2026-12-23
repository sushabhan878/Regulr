'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export function PaymentControls({devices,claims}:{devices:string[];claims:{id:string;label:string}[]}) {
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const [code,setCode]=useState('');
  async function run(body:Record<string,string>) {
    setBusy(true);setMessage('');setCode('');
    try {
      const res=await fetch('/api/payments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const result=await res.json();
      if(result.code) {
        setCode(result.code);
        setTimeout(()=>setCode(current=>current===result.code?'':current),300000);
      } else setMessage(result.message || 'Please refresh and check the payment status.');
      if(res.ok) router.refresh();
    } catch {setMessage('Connection lost. Check payment status before retrying.');}
    finally {setBusy(false);}
  }
  return <section className="card mb-5 grid grid-cols-1 gap-3 p-5 text-sm [overflow-wrap:anywhere]">
    <h2 className="font-bold">Kotak observer</h2>
    {devices.map(id=><div key={id}>Device ending {id.slice(-6)}
      <button className="ml-4 underline" disabled={busy} onClick={()=>confirm('Revoke this device? Its pending alerts will stop matching.') && run({action:'revoke',device:id})}>Revoke</button></div>)}
    <button className="w-fit rounded-control bg-accent px-4 py-2 text-accent-ink font-semibold" disabled={busy} onClick={()=>run({action:'pair'})}>Generate pairing code</button>
    {code && <p>Enter <strong className="font-mono">{code}</strong> in the production observer within five minutes. Keep this code private.</p>}
    {claims.length>0 && <form className="grid grid-cols-1 gap-3" onSubmit={async e=>{
      e.preventDefault();
      const form=e.currentTarget, values=new FormData(form);
      if(!confirm('Confirm the credit in the original bank statement. A match activates the selected plan immediately.')) return;
      await run({action:'reconcile',invoice:String(values.get('invoice')),suffix:String(values.get('suffix')),csv:String(values.get('csv'))});
      form.reset();
    }}>
      <h2 className="font-bold">Verify a claimed payment</h2>
      <select name="invoice" required className="field min-w-0">
        <option value="">Choose an invoice</option>
        {claims.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <label>Receiving account’s last four digits
        <input name="suffix" inputMode="numeric" pattern="[0-9]{4}" required className="ml-2 w-24 rounded border p-2"/>
      </label>
      <label>Paste the original Kotak CSV header and one credit row. Leave out other transactions.
        <textarea name="csv" required rows={4} maxLength={4096} className="field mt-2 block" />
      </label>
      <button disabled={busy} className="w-fit rounded-control bg-accent px-4 py-2 text-accent-ink font-bold">Check and activate if matched</button>
    </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
