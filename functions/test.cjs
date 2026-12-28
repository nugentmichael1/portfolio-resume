'use strict';
process.env.GCLOUD_PROJECT = 'demo-portfolio';
const assert = require('node:assert/strict');
const test = require('node:test');
const {readPortfolio, notify} = require('./handlers');
const functions = require('./index');
const fakeURL = 'https://hooks.slack.com/services/not/a/credential';
const midmonth = new Date('2026-12-15T19:00Z');
const budget = {costAmount: 0, currencyCode: 'USD', budgetDisplayName: 'Test'};
test('v1 entry points and original topic', () => {
  for (const f of Object.values(functions)) assert.equal(f.__endpoint.platform, 'gcfv1');
  assert.match(JSON.stringify(functions.receiveBillingNotice.__trigger), /billing-pubsub/);
  assert.ok(functions.dataCallable.__trigger.httpsTrigger);
});
test('the website gets the original nested arrays and ordering', async () => {
  const db = {collection(name) {
    return {
      orderBy(key, dir) { this.sort = [key,dir]; return this; },
      async get() { return {docs:[{data:()=>[name,...(this.sort || [])]}]}; },
    };
  }};
  assert.deepEqual(await readPortfolio(db), {
    languages:[['Languages']], projects:[['Projects','Rank','desc']],
    experience:{general:[['WorkExperience','Start','desc']],
      industry:[['WorkExperienceIndustry','Start','desc']]},
  });
});
test('zero spend is silent, positive spend and UTC month start notify via mock only', async () => {
  const messages=[];
  const mock = async (url, req) => {
    assert.equal(url,fakeURL); assert.equal(req.method,'POST'); assert.equal(req.redirect,'error');
    messages.push(JSON.parse(req.body).text); return {ok:true};
  };
  await notify(budget,midmonth,fakeURL,mock);
  assert.equal(messages.length,0);
  await notify({...budget,costAmount:1.25},midmonth,fakeURL,mock);
  await notify(budget,new Date('2026-12-01T00:10Z'),fakeURL,mock);
  assert.equal(messages[0],'Warning:  Test has incurred a total cost of $1.25 USD');
  assert.match(messages[1],/^Monthly notice/);
  assert.equal(messages.length,2);
});
test('invalid endpoint and failed delivery fail safely', async () => {
  const data={...budget,costAmount:5};
  await assert.rejects(notify(data,midmonth,'https://example.org',assert.fail),/configuration/);
  await assert.rejects(notify(data,midmonth,fakeURL,async()=>({ok:false,status:400})),/400/);
  await assert.rejects(notify(data,midmonth,fakeURL,async()=>{throw Error(fakeURL);}),/transport failed/);
});
test('real first generation Pub/Sub entry parses the sample event without sending', async () => {
  const event = {data:Buffer.from(JSON.stringify({...budget,costAmount:2})).toString('base64')};
  const orig = global.fetch;
  let posted = false;
  try {
    process.env.SLACK_WEBHOOK_URL = fakeURL;
    global.fetch = async (url) => { assert.equal(url,fakeURL);posted=true;return {ok:true}; };
    await functions.receiveBillingNotice(event, {eventId:'mock',timestamp:midmonth.toISOString(),resource:{name:'projects/demo-portfolio/topics/billing-pubsub'}});
    assert.equal(posted,true);
  } finally { global.fetch=orig; }
});
