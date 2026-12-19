import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const {KOTAK_VPA:pa,KOTAK_PAYEE:pn}=JSON.parse(readFileSync(new URL('../../.dev.vars.kotak.json',import.meta.url)));
assert(/^[a-z0-9._-]+@kotakbank$/i.test(pa) && pn.trim());
const fields=new URLSearchParams({pa,pn,am:'1.00',cu:'INR',tn:'Regulr observer test',tr:randomUUID().replaceAll('-','')});
const uri='upi://pay?'+fields.toString().replaceAll('+','%20');
mkdirSync(new URL('./build/',import.meta.url),{recursive:true});
await QRCode.toFile(fileURLToPath(new URL('./build/one-rupee.png',import.meta.url)),uri,{margin:4,scale:9,errorCorrectionLevel:'M'});
