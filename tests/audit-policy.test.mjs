import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {readdirSync,readFileSync} from 'node:fs'
import {nameStyles} from '../policy.mjs'

const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8')
const named=sheet=>"'sha256-"+createHash('sha256').update(sheet).digest('base64')+"'"
const policy=page=>Object.fromEntries(page.match(/Content-Security-Policy" content="([^"]*)"/)[1].split('; ')
  .map(directive=>{const [name,...rest]=directive.split(' ');return [name,rest]}))

test('the policy of the finished page names its own style sheets and no others',()=>{
  const page=nameStyles(file('src/page.html').replace('/*journal*/',()=>file('src/journal.css')))
  const sheets=[...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m=>m[1]),rules=policy(page)
  assert.equal(sheets.length,2)
  assert.deepEqual(rules['style-src-elem'],sheets.map(named))
  // Everything else stays shut, connections, frames, workers and forms too.
  for(const name of ['default-src','base-uri','form-action'])assert.deepEqual(rules[name],["'none'"])
  assert.deepEqual(rules['img-src'],['data:','blob:'])
  assert.equal(rules['script-src'].length,1)
  // A checkout with the line ends of Windows makes the same page.
  assert.equal(nameStyles(file('src/page.html').replace(/\r?\n/g,'\r\n')),nameStyles(file('src/page.html')))
  assert.throws(()=>nameStyles('<p>nothing to name</p>'))
})

test('the build names the styles once the page has all of them',()=>{
  const build=file('build.mjs'),call=build.slice(build.indexOf('const template=nameStyles('),build.indexOf('const license='))
  assert.match(call,/page\.html[\s\S]*\/\*journal\*\/[\s\S]*cover/)
  assert.ok(build.indexOf('const template=nameStyles(')<build.indexOf("'<!--game-->'"))
})

test('nothing in the game tries a door that the policy keeps shut',()=>{
  // Script made from text, other windows, new elements that load something,
  // and the network. A refusal would only show in the console of a player.
  const doors=/\beval\(|new Function\b|document\.write|\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon|postMessage|window\.open|createElement\('(?:style|script|iframe|object|embed)'\)|setAttribute\('on|javascript:/
  for(const name of readdirSync(new URL('../src',import.meta.url)))if(name.endsWith('.js'))assert.doesNotMatch(file('src/'+name),doors,name)
  assert.doesNotMatch(file('src/page.html'),/\son\w+=|<(?:iframe|object|embed|link|base)\b|https?:\/\/(?!www\.w3\.org)/)
})
