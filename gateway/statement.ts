type Credit = {reference:string; paise:number; time?:string};

// Positional arrays preserve Kotak's two distinct Dr / Cr columns.
function records(raw:string) {
  const rows:string[][] = [];
  const text = raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n';
  let row:string[] = [];
  const field = /(?:"((?:[^"]|"")*)"|([^",\n]*))([,\n])/y;
  while (field.lastIndex < text.length) {
    const match = field.exec(text);
    if (!match) return;
    row.push((match[1]?.replace(/""/g,'"') ?? match[2]).trim());
    if (row.length>9) return;
    if (match[3]==='\n') {
      if (row.length>1 || row[0]) rows.push(row);
      if (rows.length>501) return;
      row=[];
    }
  }
  return rows;
}

const headings = ['sl.no.','transactiondate','valuedate','description','chq/refno.','amount','dr/cr','balance','dr/cr'];
function kotakCredit(row:string[]):Credit|undefined {
  // Kotak uses UPI/payer/bank/RRN/note. Chq /Ref No. is a separate bank ID.
  const parts = row[3].split('/').map(value=>value.trim());
  const [channel,payer,bank,reference] = parts;
  if (channel.toUpperCase()!=='UPI' || !payer || !/^[a-z]{4}$/i.test(bank ?? '') ||
      !/^\d{12}$/.test(reference ?? '')) return;
  if (row[3].match(/\d+/g)?.some(n=>n.length===12 && n!==reference)) return;
  const amount = /^(\d+|\d{1,3},\d{3})(?:\.(\d{2}))?$/.exec(row[5]);
  if (!amount) return;
  const paise = Number(amount[1].replaceAll(',','') + (amount[2] ?? '00'));
  if (!Number.isSafeInteger(paise) || paise<=0) return;
  return {reference,paise};
}

export function parseStatement(text:string, includeBankTime=false) {
  const rows=records(text);
  if (!rows || rows.length<2) return;
  const [header,...body]=rows;
  const names=header.map(name=>name.toLowerCase().replace(/\s/g,''));
  const kotak=names.length===9 && headings.every((name,i)=>names[i]===name);
  if (!kotak && !(names.length===3 && names.join(',')==='account,reference,credit_inr')) return;
  const credits:Credit[]=[];
  const seen=new Set<string>();
  let debits=0, review=0;
  for (const row of body) {
    if (row.length!==header.length) return;
    let credit:Credit|undefined;
    if (kotak) {
      if (/^dr$/i.test(row[6])) { debits++; continue; }
      if (!/^cr$/i.test(row[6])) return;
      credit=kotakCredit(row);
      if (!credit) { review++; continue; }
    } else {
      if (row[0]!=='regulr-simulation' || !/^\d{12}$/.test(row[1]) ||
          !/^(1499|19999)\.00$/.test(row[2])) return;
      credit={reference:row[1],paise:Number(row[2].replace('.',''))};
    }
    if (seen.has(credit.reference)) return;
    if (includeBankTime && kotak) credit.time=row[1];
    seen.add(credit.reference);
    credits.push(credit);
  }
  return includeBankTime ? {credits,debits,review,kotak} : {credits,debits,review};
}
