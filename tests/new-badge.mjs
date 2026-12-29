// "New" means new on the government's list, not new to this site: older documents that are collected now stay without it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {shared,server} from '../scripts/assemble.mjs';
let now=Date.parse('2027-01-10T06:00:00Z');class Clock extends Date{constructor(...a){a.length?super(...a):super(now)}static now(){return now}}
const c=vm.createContext({URL,URLSearchParams,TextEncoder,btoa,atob,console,Response,Request,crypto,Date:Clock});vm.runInContext('const PAGE="";'+shared()+server().replace(/export default/,'globalThis.w=')+';globalThis.t={shape}',c);
const rec=x=>({id:'go-x',grp:'o',kind:'go',ref:'G.O. 1',dept:'Finance',title:'New bus stand',date:'2027-01-06',source:'https://cms.tn.gov.in/a.pdf',archive:'https://www.tn.gov.in/',origin:'portal',added_at:'2027-01-09T18:34:00.000Z',...x}),until=x=>c.t.shape(rec(x)).newUntil;
assert.equal(until({}),'2027-01-11T18:34:00.000Z');assert.equal(c.t.shape(rec({})).rev,c.t.shape(rec({added_at:null})).rev,'the record itself is not changed by it');
for(const [x,why] of [[{added_at:'2027-01-07T18:34:00Z'},'more than 48 hours'],[{date:'2019-05-04'},'an old order collected now'],[{date:'2026-11-20'},'dated more than 30 days before'],[{added_at:null},'no day of arrival'],[{date:'2027'},'only a year'],[{source:'https://example.org/a.pdf'},'not an official site']])assert.equal(until(x),undefined,why);
now=Date.parse('2026-12-29T06:00:00Z');assert.equal(until({date:'2026-12-20',added_at:'2026-12-28T11:00:00Z'}),undefined,'there when the site first read the lists');assert.equal(until({kind:'part',grp:'g',date:'2026-12-16',added_at:'2026-12-28T23:20:00Z'}),undefined);assert.ok(until({date:'2026-12-23',added_at:'2026-12-28T18:39:00Z'}));
const els={},el=s=>els[s]??={dataset:{},style:{},innerHTML:'',classList:{add(){},remove(){}}};
const u=vm.createContext({console,setTimeout,clearTimeout,URL,encodeURIComponent,Date:Clock,location:{origin:'https://site.test'},localStorage:{getItem:()=>null,setItem(){}},document:{querySelector:el,querySelectorAll:()=>[],documentElement:{}},fetch:async()=>({ok:true,json:async()=>({})})});
vm.runInContext(shared()+['base','home','record','pictures','coverage'].map(f=>fs.readFileSync('src/ui/'+f+'.js','utf8')).join('')+";const orgName=o=>o;let lastBrowse=null;const GROUP={};globalThis.ui={isNew,newTag,card,set:l=>{lang=l}}",u);const ui=u.ui;
assert.ok(ui.isNew({newUntil:'2026-12-29T07:00:00Z'}));assert.ok(!ui.isNew({newUntil:'2026-12-29T05:00:00Z'}),'a saved page does not keep it longer');
const tender=x=>({tender_id:'a',status:'live',title:'Road',published_at:'2026-12-28T10:00:00',closing_at:'2027-01-20T10:00:00',...x});assert.ok(ui.isNew(tender()));for(const x of [{published_at:'2026-12-26T10:00:00'},{status:'cancelled'},{published_at:null},{published_at:'2027-01-02T10:00:00'},{closing_at:'2020-01-01'}])assert.ok(!ui.isNew(tender(x)),JSON.stringify(x));
for(const [l,w] of [['en','New'],['ta','புதியது']]){ui.set(l);assert.ok(ui.card(tender()).includes('>'+w+'<'));assert.ok(!ui.card(tender({status:'cancelled'})).includes('tag new'))}
const css=fs.readFileSync('src/style.css','utf8');assert.ok(/newpulse 1\.3s ease-in-out 3\}/.test(css),'three pulses, under five seconds');assert.ok(/prefers-reduced-motion:reduce\)\{\.tag\.new\{animation:none/.test(css));
console.log('New badge checks passed');
