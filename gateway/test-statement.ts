import assert from 'node:assert/strict';
import {parseStatement} from './statement';
const header='Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr';
const row='1,19-Dec-26,19-Dec-26,"UPI/""Example"", payment/SBIN/012345678912/Test",UPI-10000000001,"19,999.00",Cr,"23,000.00",Dr';
const parse=(line:string)=>parseStatement('\uFEFF'+header+'\r\n'+line+'\r\n');
assert.deepEqual(parse(row),{credits:[{reference:'012345678912',paise:1999900}],debits:0,review:0});
assert.equal(parse(row.replace(',Cr,',',Dr,').replace(/Dr$/,'Cr'))?.debits,1);
assert.equal(parse(row.replace('19,999.00','1,499.00'))?.credits[0].paise,149900);
assert.equal(parse(row.replace('19,999.00','1.00'))?.credits[0].paise,100);
assert.equal(parse(row.replace('payment','pay\nment'))?.credits.length,1);
for (const line of [row.replace('payment','999999999999'),row.replace('012345678912',''),row.replace('UPI','NEFT'),row.replace('19,999.00','-19999.00')]) {
  assert.equal(parse(line)?.review,1);
}
for (const line of [row+'\n'+row,row.replace(',Cr,',',,Dr,'),row.replace(',Cr,',',?,'),
  row.replace('"UPI','UPI')]) assert.equal(parse(line),undefined);
const whole='22,18-12-2026 13:43,18-12-2026,UPI/Test Payer/SBIN/012345678912/Note,UPI-10000000001,951,CR,"1,054.61",CR';
assert.deepEqual(parse(whole)?.credits,[{reference:'012345678912',paise:95100}]);
for (const price of ['1499','19,999']) {
  assert.equal(parse(whole.replace('951','"'+price+'"'))?.credits[0].paise,price==='1499'?149900:1999900);
}
for (const invalid of ['951.1','-951','95,1','0','1e3']) assert.equal(parse(whole.replace('951','"'+invalid+'"'))?.review,1);
assert.equal(parse(whole.replace('012345678912','').replace('UPI-10000000001','012345678912'))?.review,1);
assert.equal(parse(whole.replace('/SBIN/','/'))?.review,1);
console.log('Kotak column mapping and CSV checks passed');
