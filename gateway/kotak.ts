// Extract credit observations only. Neither format authenticates the bank or identifies a Regulr invoice.
export type Alert = {channel:'sms'; sender:string; body:string} | {channel:'email'; body:string};

const sms = /^Received Rs\.\s*([\d,]+\.\d{2}) from .{1,120}? in your Kotak811 a\/c XX(\d{4}) on (\d{2}-[A-Za-z]{3}-\d{2})\. UPI ref no\. (\d{12})\.(?: View balance: .*)?$/;
const email = /(?:^| )You[’']ve received a UPI Credit in your Kotak A\/c \(XX(\d{4})\)\. Here[’']s the summary of your transaction: Date: (\d{2}-[A-Za-z]{3}-\d{2}) Amount: ₹\s*([\d,]+\.\d{2}) Sender: .{1,120}? UPI Reference Number \(RRN\): (\d{12})(?= |$)/;

export function parseKotakCredit(alert:Alert, expectedSuffix:string) {
  if (alert.body.length>8192 || !/^\d{4}$/.test(expectedSuffix)) return;
  const text = alert.body.replace(/\s+/g,' ').trim();
  if (alert.channel==='sms' && alert.sender!=='JD-KOTAKD-S') return;
  if ((text.match(/UPI (?:ref no\.|Reference Number)/g) ?? []).length!==1) return;
  const m = (alert.channel==='sms' ? sms : email).exec(text);
  if (!m) return;
  const [amount,account,date] = alert.channel==='sms' ? [m[1],m[2],m[3]] : [m[3],m[1],m[2]];
  if (account!==expectedSuffix || !/^(?:\d+|\d{1,3},\d{3})\.\d{2}$/.test(amount)) return;
  const amountPaise = Number(amount.replace(/[,.]/g,''));
  if (!Number.isSafeInteger(amountPaise) || amountPaise<=0) return;
  const [day,month,year] = date.split('-');
  const monthIndex = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(month);
  const parsed = new Date(Date.UTC(2000+Number(year),monthIndex,Number(day)));
  if (monthIndex<0 || parsed.getUTCDate()!==Number(day)) return;
  return {account,amountPaise,reference:m[4],date:parsed.toISOString().slice(0,10)};
}
