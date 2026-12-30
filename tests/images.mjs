// The picture rules: drawings pass, anything that can run or load is refused.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const src=fs.readFileSync('scripts/validate-images.mjs','utf8'),part=src.slice(src.indexOf('const SVG_TAGS'),src.indexOf('const walk=')).replace('export function','function');
const svgProblem=new Function(part+';return svgProblem')(),ns=' xmlns="http://www.w3.org/2000/svg"',wrap=x=>'<svg'+ns+' viewBox="0 0 10 10">'+x+'</svg>';
assert.equal(svgProblem('<?xml version="1.0" encoding="UTF-8"?>\n<!-- drawing -->\n'+wrap('<defs><linearGradient id="a"><stop offset="0" stop-color="#fff"/></linearGradient></defs><style>.b{fill:url(#a)}</style><path class="b" d="M0 0h10v10z"/><text x="1" y="2">A &amp; B</text><use href="#a"/>')),'');
for(const bad of ['<script>a()</script>','<s:script xmlns:s="http://www.w3.org/2000/svg">a()</s:script>','<path onload="a()"/>','<a href="#x"/>','<use href="https://x.test/a.svg#b"/>','<use xlink:href="&#106;avascript:a"/>','<image href="#a"/>','<set attributeName="href" to="x"/>','<foreignObject/>','<style>@import "x.css";</style>','<style>.a{fill:url(https://x.test/a)}</style>','<path style="fill:u\\72l(x)"/>','<![CDATA[x]]>','<path d="a" <script>'])assert.notEqual(svgProblem(wrap(bad)),'',bad);
assert.notEqual(svgProblem('<!DOCTYPE svg>'+wrap('')),'');assert.notEqual(svgProblem('<html><svg/></html>'),'');
execFileSync('node',['scripts/validate-images.mjs'],{stdio:'pipe'});
console.log('Image rule checks passed');
