'use client';

import { TrialLink } from '@/components/landing/trial-link';
import {PaymentQr,type Checkout} from '@/components/payment-qr';
import { useEffect,useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';

const EMPTY = {
  restaurantName: '',
  ownerName: '',
  email: '',
  phone: '',
  city: '',
  message: '',
  website: '',
};

export function SignupForm({lifetime}:{lifetime:string|null}) {
  const [plan,setPlan]=useState('monthly');
  const [session,setSession]=useState<(Checkout & {token:string})>();
  const [attempt]=useState<{token?:string}>(()=>({}));
  const [status,setStatus]=useState('');
  useEffect(()=>{
    if(!lifetime && new URLSearchParams(location.search).get('plan')==='lifetime') setPlan('lifetime');
    try{
      const saved=JSON.parse(sessionStorage.getItem('regulrCheckout')||'null');
      if(saved?.amount===1) sessionStorage.removeItem('regulrCheckout');
      else if(saved && saved.expires>Date.now()-3600000) setSession(saved);
    }catch{}
  },[lifetime]);
  useEffect(()=>{
    if(!session) return;
    let stopped=false;
    let timer:number;
    async function poll(){
      try {
        const res=await fetch('/api/signup/status',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({token:session?.token})});
        if(!res.ok) throw Error();
        const result=await res.json();
        if(stopped) return;
        setStatus(result.status);
        if(['created','resend','EXPIRED'].includes(result.status)){
          try{sessionStorage.removeItem('regulrCheckout');}catch{}
          return;
        }
      }catch{if(!stopped) setStatus('offline');}
      if(!stopped) timer=window.setTimeout(poll,5000);
    }
    void poll();
    return ()=>{stopped=true;clearTimeout(timer);};
  },[session]);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [done, setDone] = useState(false);

  const set =
    (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setForm((f) => ({ ...f, [key]: value }));
    };

  async function submit() {
    setBusy(true);
    setErrors({});
    try {
      const token=attempt.token ??= crypto.randomUUID();
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({...form,plan,token}),
      });
      if(res.ok){
        const result=await res.json();
        if(!result.qr) return setDone(true);
        const current={...result,token};
        setSession(current);
        try{sessionStorage.setItem('regulrCheckout',JSON.stringify(current));}catch{}
        return;
      }
      const body = (await res.json().catch(() => ({}))) as { message?: string; fields?: Record<string, string> };
      setErrors(body.fields ?? { form: body.message ?? 'Something went wrong. Try again.' });
    } catch {
      setErrors({ form: 'Could not send. Check your connection and try again.' });
    } finally {
      setBusy(false);
    }
  }

  async function cancelCheckout() {
    if (!session) return;
    setCancelling(true);
    setCancelError('');
    try {
      const res = await fetch('/api/signup/cancel', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ token: session.token }),
      });
      if (res.ok) {
        const result = (await res.json()) as { status?: string };
        if (result.status && ['created', 'resend', 'VERIFIED', 'OBSERVED_SUCCESS', 'RECONCILED'].includes(result.status)) {
          setStatus(result.status);
          return;
        }
      } else if (res.status !== 404) {
        setCancelError('Could not cancel checkout. Please try again.');
        return;
      }
      try {
        sessionStorage.removeItem('regulrCheckout');
      } catch {}
      attempt.token = undefined;
      setSession(undefined);
      setStatus('');
    } catch {
      setCancelError('Connection lost. Please try again to go back.');
    } finally {
      setCancelling(false);
    }
  }

  if(session){
    if(status==='created') return <div className="card p-6"><h2 className="text-xl font-bold">Payment received. Your restaurant is ready.</h2><p>Open the link in your email to set your password and access your dashboard.</p></div>;
    if(status==='resend') return <p>Payment received. If your setup email is missing, <button className="underline" onClick={()=>{setSession(undefined);setStatus('');attempt.token=undefined;}}>submit the same email again</button> to request a link. Do not pay again.</p>;
    if(['VERIFIED','OBSERVED_SUCCESS'].includes(status)) return <p>Payment received. Setting up your account...</p>;
    if(status==='EXPIRED') return <div className="card p-6">Checkout expired. If you paid, contact support with invoice {session.id}. Do not pay again.<button className="block underline" onClick={()=>{attempt.token=undefined;setSession(undefined);setStatus('');}}>Start over if unpaid</button></div>;
    return <>
      {status==='offline' && <p>Reconnecting to check payment...</p>}
      {cancelError && <p role="alert" className="mb-2 text-sm text-danger">{cancelError}</p>}
      <PaymentQr session={session} onBack={cancelCheckout} cancelling={cancelling} />
    </>;
  }
  if (done) {
    return (
      <div className="card p-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-control bg-success/10 text-success">
          <Icon name="check-circle" size={20} />
        </span>
        <h2 className="mt-4 text-xl font-bold">Thanks, {form.ownerName.split(' ')[0]}! Check your inbox</h2>
        <p className="mt-1 text-[15px] text-muted">
          Check <b className="text-fg">{form.email}</b> for instructions to open your dashboard.
          The email can take a minute to arrive. Check your spam folder if you do not see it.
        </p>
      </div>
    );
  }

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <fieldset className="min-w-0">
        <legend className="label">Choose a plan</legend>
        <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
          {[
            { id: 'monthly', title: 'Monthly', price: '₹1,499', note: 'Per month' },
            { id: 'lifetime', title: 'Lifetime', price: '₹19,999', note: lifetime || 'One-time payment' },
          ].map(({ id, title, price, note }) => {
            const selected = plan === id;
            const blocked = id === 'lifetime' && !!lifetime;
            return (
              <label key={id} className="relative flex">
                <input type="radio" name="plan" value={id} checked={selected} disabled={blocked}
                  onChange={() => setPlan(id)} className="peer sr-only" />
                <span className="flex w-full cursor-pointer flex-col rounded-2xl border border-border bg-white/[0.025] p-3 transition-colors hover:border-accent/60 peer-checked:border-accent peer-checked:bg-accent/10 peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface peer-disabled:cursor-not-allowed peer-disabled:opacity-60 sm:p-4">
                  <span className="flex items-center justify-between gap-1 text-sm font-semibold">
                    {title}
                    <span aria-hidden="true" className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border ${selected ? 'border-accent bg-accent text-accent-fg' : 'border-muted/60'}`}>
                      {selected && <Icon name="check" size={12} strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="mt-3 text-[22px] font-bold leading-tight tracking-tight sm:text-2xl">{price}</span>
                  <span className="mt-1 text-[13px] text-muted">{note}</span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-[13px] text-muted">We may discount your UPI total by up to 99 paise to identify your payment.</p>
      </fieldset>
      <TrialLink />
      <Input label="Restaurant name" required value={form.restaurantName} onChange={set('restaurantName')} error={errors.restaurantName} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Your name" required value={form.ownerName} onChange={set('ownerName')} error={errors.ownerName} autoComplete="name" />
        <Input label="City" value={form.city} onChange={set('city')} error={errors.city} />
        <Input label="Email" type="email" required value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <Input label="Phone" type="tel" required value={form.phone} onChange={set('phone')} error={errors.phone} autoComplete="tel" />
      </div>
      <Textarea
        label="Anything we should know?"
        value={form.message}
        onChange={set('message')}
        error={errors.message}
        rows={3}
        placeholder="Number of tables, outlets, when you want to start…"
      />
      {/* Hidden from people; bots fill it in. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={form.website}
        onChange={set('website')}
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
        aria-hidden="true"
      />
      {errors.form && (
        <p className="flex items-start gap-1.5 rounded-control bg-danger/10 p-3 text-[14.5px] text-danger">
          <Icon name="alert" size={15} className="mt-0.5" /> {errors.form}
        </p>
      )}
      <Button type="submit" size="lg" loading={busy}>
        Continue to UPI
      </Button>
      <p className="text-center text-[13px] text-muted">We only use these details to set up your account and contact you about it.</p>
    </form>
  );
}
