package studio.regulr.kotak;

import android.Manifest;
import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Bundle;
import android.view.WindowManager;
import android.widget.*;
import java.util.Locale;

public final class Observer extends Activity {
  private static final String DEST=Config.LIVE?"Regulr Live":"Regulr staging";
  private SharedPreferences prefs;
  private TextView status;
  private Button start,stop;
  private TextView connection;
  private volatile boolean busy;
  private final Runnable tick=new Runnable() {
    public void run(){ render(); status.postDelayed(this,1000); }
  };
  private TextView text(LinearLayout layout,String value,int size) {
    TextView t=new TextView(this);
    t.setText(value); t.setTextSize(size); t.setTextColor(Color.rgb(20,59,49)); t.setPadding(0,22,0,22);
    layout.addView(t); return t;
  }
  public void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
    prefs=CreditReceiver.prefs(this);
    ScrollView scroll=new ScrollView(this);
    LinearLayout box=new LinearLayout(this);
    box.setOrientation(LinearLayout.VERTICAL); box.setPadding(54,110,54,80);
    box.setBackgroundColor(Color.rgb(247,250,247)); scroll.addView(box); setContentView(scroll);
    text(box,"REGULR    /    KOTAK 811",15);
    text(box,DEST,31);
    text(box,"Automatic mode reads new incoming SMS while enabled, including in the background. Only matching Kotak credits for account ending "+Config.SUFFIX+" in the ranges INR 1498.01-1499 and 19998.01-19999 are reported, including unrelated credits in those ranges.",16);
    text(box,"Regulr Live receives the amount, protected reference, timestamps, device ID and availability. A matching alert activates a paid plan. Message text and names stay on the phone. Stop anytime below.",16);
    status=text(box,"",20);
    start=new Button(this); start.setText("Enable automatic reporting"); box.addView(start);
    stop=new Button(this); stop.setText("Stop reporting and clear queue"); box.addView(stop);
    connection=text(box,Cloud.prefs(this).contains("id")?"Paired with "+DEST:"Local only",16);
    Button pair=new Button(this);
    pair.setText("Pair with "+DEST);
    box.addView(pair);
    pair.setOnClickListener(v->{
      if(busy || prefs.contains("autoStart")) return;
      EditText input=new EditText(this);
      input.setHint("20-character code");
      input.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
      input.setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO);
      android.app.AlertDialog dialog=new android.app.AlertDialog.Builder(this)
        .setTitle("Pair this phone?")
        .setMessage("Enter the code from "+DEST+". Reporting requires opt-in.")
        .setView(input).setNegativeButton("Cancel",null)
        .setPositiveButton("Pair",(d,w)->{
          String code=input.getText().toString().replaceAll("[ -]","").toLowerCase(Locale.ROOT);
          if(!code.matches("[a-f0-9]{20}")){connection.setText("Invalid code format");return;}
          busy=true;
          connection.setText("Pairing…");
          new Thread(()->{
            try {
              Cloud.pair(this,code);
              prefs.edit().remove("proof").apply();
              if (Config.LIVE) {
                runOnUiThread(()->connection.setText("Paired with Regulr Live"));
                return;
              }
              String fake=String.format(Locale.ROOT,"%012d",new java.security.SecureRandom().nextInt(1000000000));
              Cloud.submit(this,Cloud.digest(fake,true),149900,true);
              runOnUiThread(()->connection.setText("Paired · simulated alert delivered"));
            } catch(Exception e) {runOnUiThread(()->connection.setText("Check failed. Request a new code."));}
            finally {busy=false;}
          }).start();
        }).create();
      dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
      dialog.show();
    });
    start.setOnClickListener(v->{
      if (allowed()) arm();
      else requestPermissions(new String[]{Manifest.permission.RECEIVE_SMS},1);
    });
    stop.setOnClickListener(v->{ prefs.edit().clear().apply(); CreditReceiver.enable(this,false); Sync.schedule(this,false); render(); });
  }
  private boolean allowed(){return checkSelfPermission(Manifest.permission.RECEIVE_SMS)==PackageManager.PERMISSION_GRANTED;}
  public void onRequestPermissionsResult(int id,String[] names,int[] grants){
    super.onRequestPermissionsResult(id,names,grants);
    if(id==1 && allowed()) arm();
    else Toast.makeText(this,"Permission unavailable. Check has not started.",Toast.LENGTH_LONG).show();
  }
  private void arm(){
    prefs.edit().clear().putString("suffix",Config.SUFFIX).putLong("autoStart",System.currentTimeMillis()).apply();
    CreditReceiver.enable(this,true); Sync.schedule(this,true); render();
  }
  private void render(){
    boolean on=prefs.contains("autoStart");
    start.setEnabled(Config.LIVE && !on && !busy && Cloud.prefs(this).contains("id"));
    stop.setEnabled(on);
    long time=prefs.getLong("sync",0);
    status.setText(!on?"Automatic reporting off":!allowed()?"SMS permission missing":time==0?"Connecting...":"Automatic reporting on. Last sync "+java.text.DateFormat.getDateTimeInstance().format(new java.util.Date(time)));
  }
  protected void onResume(){super.onResume(); tick.run();}
  protected void onPause(){status.removeCallbacks(tick); super.onPause();}
}
