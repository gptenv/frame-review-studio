import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{buildVtt,manifest} from './worker.mjs';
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
