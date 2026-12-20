import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{buildVtt,manifest,reviewPack} from './worker.mjs';
test('captions escape markup and use millisecond timestamps',()=>{
  assert.match(buildVtt([{start:1.25,end:2.5,text:'<hello>'}]),/00:00:01.250 --> 00:00:02.500\n&lt;hello&gt;/);
  assert.throws(()=>buildVtt([{start:2,end:1,text:'bad'}]));
});
test('review notes are validated and sorted',()=>{
  assert.deepEqual(manifest([{time:2,text:' b '},{time:1,text:'a'}]).notes,[{time:1,text:'a'},{time:2,text:'b'}]);
  assert.throws(()=>manifest([{time:-1,text:'bad'}]));
});
test('MCP lists and calls tools',async()=>{
  const request=method=>new Request('https://example.com/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,...method})});
  const list=await (await worker.fetch(request({method:'tools/list'}))).json();
  assert.equal(list.result.tools.length,2);
  const call=await (await worker.fetch(request({method:'tools/call',params:{name:'review_manifest',arguments:{notes:[{time:1,text:'ok'}]}}}))).json();
  assert.equal(JSON.parse(call.result.content[0].text).notes[0].text,'ok');
});
test('review export protects spreadsheet cells and validates input',()=>{
  const pack=reviewPack({notes:[{time:1,text:'=1+1'}],cues:[]});
  assert.match(pack.csv,/"'=1\+1"/);
  assert.match(pack.captions,/^WEBVTT/);
  assert.throws(()=>reviewPack({notes:[{time:-1,text:'bad'}]}));
  const aligned=reviewPack({notes:[{time:2,text:'review'}],cues:[{start:1,end:3,text:'one'},{start:2,end:4,text:'two'}]});
  assert.deepEqual(aligned.timeline[0].captions,['one','two']);
  assert.deepEqual(aligned.captionOverlaps,[2]);
});
test('Stripe delivery requires a matching paid session',async()=>{
  const original=globalThis.fetch;let hash;
  globalThis.fetch=async(url,options)=>{
    if(options?.method==='POST'){hash=options.body.get('metadata[report_hash]');return Response.json({id:'cs_test_example',url:'https://checkout.stripe.com/example'})}
    return Response.json({payment_status:'paid',amount_total:300,currency:'usd',metadata:{product:'frame-review-studio',report_hash:hash}});
  };
  const body=JSON.stringify({notes:[{time:1,text:'check'}],cues:[]});
  const call=(path,data,headers={})=>worker.fetch(new Request('https://example.com'+path,{method:'POST',body:data,headers}),{STRIPE_SECRET_KEY:'test-only'});
  try{
    assert.equal((await call('/v1/checkout',body)).status,200);
    assert.equal((await call('/v1/stripe-review-pack',body,{'stripe-checkout-session':'cs_test_example'})).status,200);
    assert.equal((await call('/v1/stripe-review-pack',JSON.stringify({notes:[],cues:[]}),{'stripe-checkout-session':'cs_test_example'})).status,402);
  }finally{globalThis.fetch=original}
});
