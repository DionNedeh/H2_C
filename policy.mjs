import {createHash} from 'node:crypto'

// The page's own style sheets are finished when it is built, so its policy can
// name them the way it names the script. A sheet that got in by any other door
// then does nothing. Older browsers do not know the directive and go on using
// style-src, which also covers the few style attributes inside the drawings.
export function nameStyles(page){
  // A browser hashes the text it has read, and reading drops carriage returns.
  const text=page.replace(/\r\n?/g,'\n')
  const names=[...text.matchAll(/<style>([\s\S]*?)<\/style>/g)]
    .map(([,sheet])=>"'sha256-"+createHash('sha256').update(sheet).digest('base64')+"'")
  if(!names.length||!text.includes("style-src 'unsafe-inline'"))throw Error('No style sheet or no policy to name it in')
  return text.replace("style-src 'unsafe-inline'","style-src 'unsafe-inline'; style-src-elem "+names.join(' '))
}
