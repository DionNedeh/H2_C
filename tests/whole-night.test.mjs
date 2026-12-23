import test from 'node:test'
import {night,play} from './night.mjs'

// The assembled game from the first key to the last star. Every deed goes
// through the keys and clicks of main.js, the ledger in night.mjs is compared
// with everything that counts or tells the night, and the page could be closed
// after any of them. `DEEP=1` really closes and reopens it each time.
test('the whole night can be played to 54 stars, 54 lights and 13 stories, and saved after every deed',async()=>{
  await play(await night({deep:!!process.env.DEEP}))
})
