package studio.regulr.kotak;
public class TestKotak {
  public static void main(String[] args) {
    long t=java.time.Instant.parse("2026-12-19T06:14:00Z").toEpochMilli();
    String sms="Received Rs.1.00 from Test Person in your Kotak811 a/c XX1234 on 19-Dec-26. UPI ref no. 012345678912. View balance: example";
    assert Kotak.paise(sms)==100;
    assert "012345678912".equals(Kotak.reference(Kotak.SENDER,sms,"1234",t-5000,t,t));
    assert null==Kotak.reference("UNKNOWN",sms,"1234",t-5000,t,t);
    assert null==Kotak.reference(Kotak.SENDER,sms,"4321",t-5000,t,t);
    assert null==Kotak.reference(Kotak.SENDER,sms,"1234",t-900000,t-900000,t);
    assert null==Kotak.reference(Kotak.SENDER,sms,"1234",t-5000,t-6000,t);
    for(String bad:new String[]{sms.replace("1.00","149.00"),sms.replace("Received","Debited"),sms.replace("19-Dec","18-Dec")})
      assert null==Kotak.reference(Kotak.SENDER,bad,"1234",t-5000,t,t);
    for(String price:new String[]{"1,499.00","1499.00","19,999.00","19999.00"}){
      String example=sms.replace("1.00",price);
      assert Kotak.reference(Kotak.SENDER,example,"1234",t-5000,t,t)!=null;
      assert Kotak.paise(example)==(price.contains("499")?149900:1999900);
    }
    String fractional=sms.replace("1.00","1,498.01");
    assert Kotak.reference(Kotak.SENDER,fractional,"1234",t-990000,t,t)!=null;
    assert Kotak.paise(fractional)==149801;
    assert Kotak.paise(sms.replace("1.00","19,998.99"))==1999899;
    assert Kotak.reference(Kotak.SENDER,sms.replace("1.00","1498.00"),"1234",t-5000,t,t)==null;
    System.out.println("Kotak local parser checks passed");
  }
}
