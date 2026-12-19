package studio.regulr.kotak;

import android.content.*;
import android.content.pm.PackageManager;
import android.provider.Telephony;
import android.telephony.SmsMessage;

public final class CreditReceiver extends BroadcastReceiver {
  static SharedPreferences prefs(Context c) { return c.getSharedPreferences("pilot",Context.MODE_PRIVATE); }
  static void enable(Context c,boolean active) {
    c.getPackageManager().setComponentEnabledSetting(new ComponentName(c,CreditReceiver.class),
      active?PackageManager.COMPONENT_ENABLED_STATE_ENABLED:PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
      PackageManager.DONT_KILL_APP);
  }
  public void onReceive(Context c,Intent intent) {
    if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
    SharedPreferences p=prefs(c);
    long start=p.getLong("autoStart",0), now=System.currentTimeMillis();
    if (start<=0 || now<start || !Config.LIVE) { enable(c,false); return; }
    SmsMessage[] messages=Telephony.Sms.Intents.getMessagesFromIntent(intent);
    if (messages==null || messages.length==0 || messages.length>12) return;
    StringBuilder body=new StringBuilder();
    for (SmsMessage part:messages) {
      if (part==null || !Kotak.SENDER.equals(part.getOriginatingAddress()) || part.getMessageBody()==null) return;
      body.append(part.getMessageBody());
    }
    String ref=Kotak.reference(Kotak.SENDER,body.toString(),p.getString("suffix",""),start,messages[0].getTimestampMillis(),now);
    if (ref==null) return;
    int amount=Kotak.paise(body.toString());
    if(amount==100) return;
    try {
      String digest=Cloud.digest(ref,false);
      p.edit().putString("q."+digest,amount+":"+messages[0].getTimestampMillis()).apply();
      Sync.retry(c);
      PendingResult pending=goAsync();
      new Thread(()->{try {Sync.flush(c);} finally {pending.finish();}}).start();
    } catch(Exception ignored) { /* Never store raw references. */ }
  }
}
