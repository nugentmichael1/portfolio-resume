// Node 22+. The default action and preview never invoke the AWS CLI.
import assert from 'node:assert/strict';
import {readFileSync, readdirSync, lstatSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {Script} from 'node:vm';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const stack = 'nugent-portfolio';
const files = ['mn.svg','trace.png','search.png','gomoku.png','index.css','polish.css',
  'resume.css','theme.js','index.js','resume.js','404.html','resume.html','index.html'];
const types = {svg:'image/svg+xml',png:'image/png',css:'text/css; charset=utf-8',
  js:'text/javascript; charset=utf-8',html:'text/html; charset=utf-8'};
const mime = name => types[name.split('.').pop()];
const template = readFileSync('hosting.yaml','utf8').replaceAll('\r\n','\n');
const csp = template.match(/ContentSecurityPolicy: "([^"]+)"/)[1];
const data = new Map();
assert.deepEqual(readdirSync('site').sort(), [...files].sort(), 'Unexpected or missing public files');
for (const name of files) {
  assert(lstatSync('site/'+name).isFile(), 'Only regular files are allowed');
  const content = readFileSync('site/'+name);
  assert(content.length && mime(name), name);
  data.set(name,content);
  if (name.endsWith('.js')) new Script(content.toString(),{filename:name});
}
for (const name of files.filter(n => n.endsWith('.html'))) {
  const html = data.get(name).toString();
  assert(!/<script(?! src=)|\s(?:style|on\w+)=|<style\b|firebase|javascript:/i.test(html),name);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for (const [,ref] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https:|mailto:)/.test(ref)) continue;
    assert(ref.startsWith('#') ? ids.includes(ref.slice(1)) : data.has(ref.replace(/^\//,'') || 'index.html'),ref);
  }
}
// Exercise the same viewer-request handler that CloudFormation will publish.
const code = template.split('FunctionCode: |\n')[1].split('\n  CDN:')[0];
const redirect = new Script(code+'\nhandler').runInNewContext();
const event = host => ({request:{headers:{host:{value:host}},uri:'/resume.html',
  querystring:{tag:{multiValue:[{value:'a'},{value:'b'}]},q:{value:'a%20b'}}}});
for (const host of ['nugentmichael.com','example.cloudfront.net']){
  const e = event(host);
  assert.equal(redirect(e),e.request);
}
const result = redirect(event('www.nugentmichael.com'));
assert.equal(result.statusCode,301);
assert.equal(result.headers.location.value,'https://nugentmichael.com/resume.html?tag=a&tag=b&q=a%20b');
console.log('Local checks passed. Verified '+files.length+' public files, references, scripts and redirect behavior.');

const [action='check',profile,account,flag] = process.argv.slice(2);
if (action==='preview') {
  const server = createServer((req,res)=>{
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end();
    const requested = req.url.split('?')[0].slice(1) || 'index.html';
    const name = data.has(requested) ? requested : '404.html';
    res.writeHead(requested===name?200:404,{'Content-Type':mime(name),
      'Content-Security-Policy':csp,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
      'X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'});
    res.end(data.get(name));
  });
  server.listen(8794,'127.0.0.1',()=>console.log('Preview at http://127.0.0.1:8794/'));
} else if (action==='publish') {
  assert(flag==='--apply' && /^[0-9]{12}$/.test(account) && /^[\w.-]+$/.test(profile),
    'Publishing requires a named profile, expected AWS account ID and --apply.');
  const aws = (...args) => {
    const out = execFileSync('aws',[...args,'--profile',profile,'--region','us-east-1',
      '--no-cli-pager','--output','json'],{encoding:'utf8'});
    return out.trim() ? JSON.parse(out) : {};
  };
  assert.equal(aws('sts','get-caller-identity').Account,account,'Wrong AWS account');
  const s = aws('cloudformation','describe-stacks','--stack-name',stack).Stacks[0];
  assert(['CREATE_COMPLETE','UPDATE_COMPLETE'].includes(s.StackStatus),'Stack is not ready');
  const {Bucket,Distribution,Host} = Object.fromEntries(s.Outputs.map(o=>[o.OutputKey,o.OutputValue]));
  assert(Bucket.startsWith(stack+'-content-') && Distribution && Host.endsWith('.cloudfront.net'));
  assert.equal(aws('s3api','get-bucket-versioning','--bucket',Bucket,'--expected-bucket-owner',account).Status,'Enabled');
  // Explicit keys only. Never sync the project root or delete previous objects.
  for (const name of files) {
    const uploaded = aws('s3api','put-object','--expected-bucket-owner',account,
      '--bucket',Bucket,'--key','site/'+name,'--body','site/'+name,'--content-type',mime(name),
      '--cache-control','public, max-age=60, s-maxage=300');
    console.log(name,uploaded.VersionId);
  }
  if (process.argv[6]==='--wait-for-cache') {
    console.log('No CloudFront permissions needed. Allow five minutes for cached files to expire before verification.');
  } else {
    const id=aws('cloudfront','create-invalidation','--distribution-id',Distribution,'--paths','/*').Invalidation.Id;
    aws('cloudfront','wait','invalidation-completed','--distribution-id',Distribution,'--id',id);
  }
  console.log('Published to https://'+Host+'/');
} else assert.equal(action,'check','Choose check, preview or publish');
