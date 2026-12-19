package studio.regulr.kotak;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyProperties;
import android.security.keystore.KeyProtection;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class Cloud {
  private static final String BASE=Config.LIVE?"https://regulr.studio":"https://regulr-youpi-staging.sushabhanmajumder878.workers.dev";
  private static final String ALIAS=Config.LIVE?"regulr-live":"regulr-stage";
  static SharedPreferences prefs(Context c){return c.getSharedPreferences("connection",Context.MODE_PRIVATE);}
  private static KeyStore store() throws Exception {
    KeyStore s=KeyStore.getInstance("AndroidKeyStore"); s.load(null); return s;
  }
  private static String sign(String data) throws Exception {
    Mac mac=Mac.getInstance("HmacSHA256");
    mac.init(store().getKey(ALIAS,null));
    StringBuilder result=new StringBuilder();
    for(byte b:mac.doFinal(data.getBytes(StandardCharsets.UTF_8))) result.append(String.format(java.util.Locale.ROOT,"%02x",b&255));
    return result.toString();
  }
  private static JSONObject post(String path,JSONObject json,boolean signed) throws Exception {
    HttpsURLConnection c=(HttpsURLConnection)new URL(BASE+path).openConnection();
    try {
      c.setInstanceFollowRedirects(false); c.setConnectTimeout(10000); c.setReadTimeout(10000);
      c.setDoOutput(true); c.setRequestMethod("POST"); c.setRequestProperty("Content-Type","application/json");
      String raw=json.toString();
      if(signed){
        String stamp=json.getString("timestamp");
        c.setRequestProperty("X-Device-Id",json.getString("deviceId"));
        c.setRequestProperty("X-Timestamp",stamp);
        c.setRequestProperty("X-Signature",sign(raw+":"+stamp));
      }
      byte[] bytes=raw.getBytes(StandardCharsets.UTF_8);
      c.setFixedLengthStreamingMode(bytes.length);
      try(OutputStream out=c.getOutputStream()){out.write(bytes);}
      if(c.getResponseCode()!=200) throw new java.io.IOException("Rejected");
      try(InputStream in=c.getInputStream()){
        java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream();
        byte[] b=new byte[512]; int n;
        while((n=in.read(b))!=-1){buf.write(b,0,n); if(buf.size()>4096) throw new java.io.IOException();}
        return new JSONObject(buf.toString("UTF-8"));
      }
    } finally {c.disconnect();}
  }
  static void pair(Context c,String code) throws Exception {
    JSONObject r=post(Config.LIVE?"/api/kotak/pair":"/api/v1/pollers/android/pair",new JSONObject().put("code",code),false);
    SecretKeySpec key=new SecretKeySpec(r.getString("signingKey").getBytes(StandardCharsets.UTF_8),"HmacSHA256");
    store().setEntry(ALIAS,new KeyStore.SecretKeyEntry(key),new KeyProtection.Builder(KeyProperties.PURPOSE_SIGN)
      .setDigests(KeyProperties.DIGEST_SHA256).build());
    prefs(c).edit().putString("id",r.getString("deviceId")).apply();
  }
  static String digest(String ref,boolean test) throws Exception {
    return sign((test?"test:":"kotak:")+ref);
  }
  static JSONObject report(Context c,JSONObject data) throws Exception {
    if(!Config.LIVE) throw new java.io.IOException();
    JSONObject reply=post("/api/kotak/auto",data.put("deviceId",prefs(c).getString("id",""))
        .put("timestamp",System.currentTimeMillis()),true);
    if(!reply.getBoolean("received")) throw new java.io.IOException();
    return reply;
  }
  static void submit(Context c,String proof,int amount,boolean test) throws Exception {
    JSONObject data=new JSONObject().put("deviceId",prefs(c).getString("id",""))
      .put("timestamp",System.currentTimeMillis()).put("paise",amount)
      .put("digest",proof).put("simulated",test);
    if(!post(Config.LIVE?"/api/kotak/credit":"/stage/credit",data,true).getBoolean("received")) throw new java.io.IOException();
  }
}
