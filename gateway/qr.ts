import QRCode from 'qrcode';

export async function checkoutQr(url:string) {
  return QRCode.toString(url,{type:'svg',margin:2,width:190,errorCorrectionLevel:'M'});
}

// Never call this with staging data. Only a verified receiver may supply the VPA.
export function upiRequest(vpa:string, name:string, paise:number, paymentId:string) {
  if (!/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9._-]{2,64}$/.test(vpa) ||
      !name.trim() || !Number.isInteger(paise) || ![149900,1999900].some(base=>paise<=base && paise>base-100) || !/^[0-9a-f]{32}$/.test(paymentId.replaceAll('-','')))
    throw Error('Invalid payment request');
  return 'upi://pay?'+new URLSearchParams({pa:vpa,pn:name.trim(),am:(paise/100).toFixed(2),
    cu:'INR',tn:'Regulr',tr:paymentId.replaceAll('-','')}).toString().replaceAll('+','%20');
}
