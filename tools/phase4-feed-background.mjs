import assert from 'node:assert/strict';
const base='http://127.0.0.1:8080/api/';
const body={email:crypto.randomUUID()+'@example.test',password:crypto.randomUUID()};
await fetch(base+'auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>assert.equal(r.status,201));
const {accessToken}=await fetch(base+'auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
const headers={Authorization:'Bearer '+accessToken};
await fetch(base+'test-feed?enabled=true',{method:'PUT',headers}).then(r=>assert.equal(r.status,200));
// No browser, no POST /test-feed sync call. Give the scheduler two intervals.
await new Promise(r=>setTimeout(r,32000));
const status=(await fetch(base+'test-feed',{headers}).then(r=>r.json()))[0];assert.ok(status.last_sync);assert.equal(status.stale,false);
const view=await fetch(base+'workspace?shared=false',{headers}).then(r=>r.json());assert.equal(view.ledger.filter(x=>x.description.startsWith('TEST')).length,3);
await fetch(base+'test-feed?enabled=false',{method:'PUT',headers}).then(r=>assert.equal(r.status,200));
const stopped=(await fetch(base+'test-feed',{headers}).then(r=>r.json()))[0];assert.equal(stopped.enabled,false);assert.ok(stopped.revoked_at);
console.log('PASS no-browser scheduled feed, three deduplicated events, last sync and consent revoke');

