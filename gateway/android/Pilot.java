package studio.regulr.pilot;
import android.app.Activity;
import android.os.Bundle;
import android.util.Log;
import android.widget.TextView;
import com.youpi.observer.ApiClient;

public final class Pilot extends Activity {
  private static final String BASE="https://regulr-youpi-staging.sushabhanmajumder878.workers.dev";
  private TextView status;
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    status=new TextView(this);
    status.setPadding(64,160,64,64);
    status.setTextSize(21);
    setContentView(status);
    String token=getIntent().getStringExtra("token");
    String merchant=getIntent().getStringExtra("merchant");
    String invoice=getIntent().getStringExtra("payment");
    String ref=getIntent().getStringExtra("reference");
    if (token==null || merchant==null || invoice==null || ref==null ||
        !token.matches("[0-9a-f]{64}") || !invoice.matches("[a-f0-9-]{36}") || !ref.matches("[0-9]{12}")) {
      show("Waiting for a test from the computer.");
      return;
    }
    show("Checking the staging connection…");
    new Thread(()->{
      ApiClient client=new ApiClient(this);
      try {
        if (!client.pair(BASE,token,"Regulr pilot",merchant,"v1",0)) { show("Pairing failed"); return; }
        Log.i("RegulrPilot","paired "+client.getDeviceId());
        if (!client.sendHeartbeat()) { show("Heartbeat failed"); return; }
        boolean ok=client.sendSms("REGULR-TEST","INR 1499.00 credited UTR "+ref+" order "+invoice,System.currentTimeMillis());
        show(ok?"Test credit delivered":"Delivery failed");
      } finally { client.unpair(); }
    }).start();
  }
  private void show(String message) {
    Log.i("RegulrPilot",message);
    runOnUiThread(()->status.setText("Regulr  ·  Android pilot\n\n"+message+"\n\nSimulation only. No SMS read and no money transferred."));
  }
}
