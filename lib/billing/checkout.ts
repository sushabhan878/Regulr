import {checkoutQr,upiRequest} from '@/gateway/qr';
import {ok} from '@/lib/api';

export async function checkout(row:Record<string,unknown>,direct:{vpa:string;name:string}){
    const uri=upiRequest(direct.vpa,direct.name,Number(row.amount_paise),String(row.id));
    const qr=Buffer.from(await checkoutQr(uri)).toString('base64');
    return ok({id:row.id,amount:Number(row.amount_paise)/100,qr,uri,payee:direct.name,vpa:direct.vpa,
      expires:new Date(String(row.created_at)).getTime()+900000},{headers:{'Cache-Control':'no-store'}});
}
