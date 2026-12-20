import {HTTPFacilitatorClient} from '@x402/core/server';
import {paymentMiddleware,x402ResourceServer} from '@x402/hono';
import {ExactEvmScheme} from '@x402/evm/exact/server';
import {Hono} from 'hono';

const payTo='0x8CDcbCAC0453b1e94aFf0DDB552d409fea6b7F9F';
const price=300;
const server=new x402ResourceServer(new HTTPFacilitatorClient({url:'https://facilitator.payai.network'})).register('eip155:8453',new ExactEvmScheme());
const app=new Hono();
app.use('/v1/review-pack',paymentMiddleware({'POST /v1/review-pack':{accepts:{scheme:'exact',network:'eip155:8453',price:'$3.00',payTo},description:'Frame Review Studio review export',mimeType:'application/json'}},server));
app.post('/v1/review-pack',c=>c.json(c.env.report));
const json=(value,status=200)=>Response.json(value,{status});
async function digest(report){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(report)));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
async function stripe(path,key,options={}){return fetch(`https://api.stripe.com/v1/${path}`,{...options,headers:{Authorization:`Bearer ${key}`,...options.headers}})}
export async function paymentFetch(request,env,makeReport){
  const url=new URL(request.url);
  if(url.pathname==='/payments' && request.method==='GET') return json({service:'Frame Review Studio',priceUsd:3,free:'Use the browser workspace or MCP build_vtt and review_manifest tools.',stripeConfigured:!!env.STRIPE_SECRET_KEY,checkout:'/v1/checkout',stripeDelivery:'/v1/stripe-review-pack',x402:'/v1/review-pack',manual:{ethEvm:payTo,bitcoin:'bc1q7x4n86m5u8lkekzlqjwqnx2fdjdzm0elgwuud5',interac:'jeremy@jeremycarter.ca',paypal:'jeremy@jeremycarter.ca'},manualTerms:'Arrange payment and delivery manually. Transfers do not automatically unlock reports.'});
  if(request.method!=='POST' || !['/v1/review-pack','/v1/checkout','/v1/stripe-review-pack'].includes(url.pathname)) return json({error:'Not found'},404);
  let report;
  try {const reader=request.clone().body?.getReader();let size=0;const chunks=[];if(!reader)throw Error('Missing body');while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return json({error:'Request exceeds 256 KiB'},413)}chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}report=makeReport(JSON.parse(new TextDecoder().decode(bytes)));}
  catch(e){return json({error:e.message},400)}
  if(url.pathname==='/v1/review-pack'){
    const response=await app.fetch(request,{report});
    if(response.status===402 && response.headers.has('payment-required')){const headers=new Headers(response.headers);headers.set('content-type','application/json');return new Response(atob(headers.get('payment-required')),{status:402,headers});}
    return response;
  }
  if(!env.STRIPE_SECRET_KEY)return json({error:'Stripe checkout is not configured'},503);
  const hash=await digest(report);
  try{
    if(url.pathname==='/v1/checkout'){
      const body=new URLSearchParams({mode:'payment',success_url:`${url.origin}/payments?session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${url.origin}/payments`,'line_items[0][price_data][currency]':'usd','line_items[0][price_data][unit_amount]':String(price),'line_items[0][price_data][product_data][name]':'Frame Review Studio review export','line_items[0][quantity]':'1','metadata[product]':'frame-review-studio','metadata[report_hash]':hash});
      const response=await stripe('checkout/sessions',env.STRIPE_SECRET_KEY,{method:'POST',body});const session=await response.json();
      return response.ok && session.url ? json({checkoutUrl:session.url,sessionId:session.id}) : json({error:'Stripe could not create checkout'},502);
    }
    const id=request.headers.get('stripe-checkout-session');if(!/^cs_[A-Za-z0-9_]+$/.test(id||''))return json({error:'Valid Stripe checkout session required'},400);
    const response=await stripe(`checkout/sessions/${encodeURIComponent(id)}`,env.STRIPE_SECRET_KEY);const session=await response.json();
    if(!response.ok || session.payment_status!=='paid' || session.amount_total!==price || session.currency!=='usd' || session.metadata?.product!=='frame-review-studio' || session.metadata?.report_hash!==hash)return json({error:'Payment does not match this report'},402);
    return json(report);
  }catch{return json({error:'Stripe request failed'},502)}
}
