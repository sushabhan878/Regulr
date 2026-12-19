import assert from 'node:assert/strict';
import { parseKotakCredit } from './kotak';

const sender='JD-KOTAKD-S';
const sms=(body:string,from=sender)=>parseKotakCredit({channel:'sms',sender:from,body},'1234');
const email=(body:string)=>parseKotakCredit({channel:'email',body},'1234');
const message='Received Rs.1.00 from Test Person in your Kotak811 a/c XX1234 on 19-Dec-26. UPI ref no. 012345678912. View balance: [redacted]';
const mail=`You’ve received a UPI Credit in your Kotak A/c (XX1234).
Here’s the summary of your transaction:
Date: 19-Dec-26
Amount: ₹1.00
Sender: Test Person
UPI Reference Number (RRN): 012345678912
View balance: [redacted]`;
assert.deepEqual(sms(message),{account:'1234',amountPaise:100,reference:'012345678912',date:'2026-12-19'});
assert.deepEqual(sms(message),email(mail));
assert.equal(sms(message.replace('1.00','1,499.00'))?.amountPaise,149900);
assert.equal(email(mail.replace('1.00','19,999.00'))?.amountPaise,1999900);
assert(!sms(message,'UNKNOWN'));
assert(!sms(message.replace('XX1234','XX1111')));
assert(!sms(message.replace('1.00','1,49.00')));
assert(!email(mail.replace('Credit','Debit')));
assert(!email(mail.replace('19-Dec','31-Feb')));
assert(!email(mail+' '+mail));
console.log('Kotak alert tests passed');
