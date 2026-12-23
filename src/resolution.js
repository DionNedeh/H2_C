// How many pixels to draw, and on how large a canvas, for a window of w by h.
// Limit the pixels drawn. Stretching from almost full size costs half of the
// finest detail and saves little, so go all the way when it is close.
// High enlarges the scene itself in its last pass, so its canvas always
// matches the screen. Light draws on the canvas and leaves that to the browser.
// A machine that falls behind draws a smaller `share` of both sides.
export function resolution(w,h,screen,high,share=1){
  const native=Math.min(screen,high?1.65:1)
  let ratio=Math.min(native,Math.sqrt((high?3200000:1050000)/(w*h)))
  if(high&&ratio>native*.91)ratio=native
  ratio*=share
  const density=high?screen:ratio
  return {width:Math.max(1,Math.round(w*density)),height:Math.max(1,Math.round(h*density)),
    scale:ratio/density,dense:density===screen}
}
