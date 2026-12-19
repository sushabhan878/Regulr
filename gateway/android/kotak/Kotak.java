package studio.regulr.kotak;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

final class Kotak {
  static final long WINDOW = 15*60*1000L;
  static final String SENDER = "JD-KOTAKD-S";
  private static final Pattern CREDIT = Pattern.compile(
    "^Received Rs[.]\\s*(?:1[.]00|(?:1,?499|19,?999)[.]00|(?:1,?498|19,?998)[.](?!00)[0-9]{2}) from .{1,120}? in your Kotak811 a/c XX([0-9]{4}) on ([0-9]{2}-[A-Za-z]{3}-[0-9]{2})[.] UPI ref no[.] ([0-9]{12})[.](?: View balance: .*)?$");
  static int paise(String body) {
    String prefix=body.replaceAll("\\s+"," ").trim().split(" from ",2)[0].replace(",","");
    return Integer.parseInt(prefix.substring(12).trim().replace(".",""));
  }
  static String reference(String sender,String body,String suffix,long start,long sent,long now) {
    if (!SENDER.equals(sender) || body==null || body.length()>2048 || start<=0 ||
        now<start || now-sent>=WINDOW || sent<start || sent>now+60000) return null;
    Matcher m=CREDIT.matcher(body.replaceAll("\\s+"," ").trim());
    if (!m.matches() || !m.group(1).equals(suffix)) return null;
    String date=DateTimeFormatter.ofPattern("dd-MMM-yy",Locale.ENGLISH)
      .withZone(ZoneId.of("Asia/Kolkata")).format(Instant.ofEpochMilli(sent));
    return date.equals(m.group(2))?m.group(3):null;
  }
}
