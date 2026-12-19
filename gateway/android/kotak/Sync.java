package studio.regulr.kotak;
import android.app.job.*;
import android.content.*;
import org.json.JSONObject;

public final class Sync extends JobService {
  static JobInfo.Builder job(Context c,int id){
    return new JobInfo.Builder(id,new ComponentName(c,Sync.class))
      .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true);
  }
  static void retry(Context c){
    c.getSystemService(JobScheduler.class).schedule(job(c,2).setBackoffCriteria(10000,JobInfo.BACKOFF_POLICY_LINEAR).build());
  }
  static void schedule(Context c,boolean on){
    JobScheduler jobs=c.getSystemService(JobScheduler.class);
    if(on) jobs.schedule(job(c,1).setPeriodic(900000).build());
    else jobs.cancel(1);
    retry(c);
    new Thread(()->flush(c)).start();
  }
  static synchronized boolean flush(Context c){
    SharedPreferences p=CreditReceiver.prefs(c);
    boolean on=p.contains("autoStart") && c.checkSelfPermission(android.Manifest.permission.RECEIVE_SMS)==0;
    try {
      Cloud.report(c,new JSONObject().put("kind","state").put("enabled",on));
      if(!on) return true;
      for(String k:p.getAll().keySet()){
        if(!k.startsWith("q.") || !p.contains("autoStart")) continue;
        String[] parts=p.getString(k,"0:0").split(":");
        long sent=Long.parseLong(parts[1]);
        int amount=Integer.parseInt(parts[0]);
        if(System.currentTimeMillis()-sent<Kotak.WINDOW && amount!=100)
          Cloud.report(c,new JSONObject().put("kind","credit").put("digest",k.substring(2))
            .put("paise",amount).put("sentAt",sent));
        p.edit().remove(k).apply();
      }
      p.edit().putLong("sync",System.currentTimeMillis()).apply();
      return true;
    } catch(Exception e){return false;}
  }
  public boolean onStartJob(JobParameters p){
    new Thread(()->jobFinished(p,!flush(this))).start();
    return true;
  }
  public boolean onStopJob(JobParameters p){return true;}
}
