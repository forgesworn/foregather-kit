import {encode,decode,isDark} from '@forgesworn/qr';
import {start} from '@forgesworn/qr/camera';
import {createPairingLink,parsePairingLink} from './handoff.mjs';
export function createPairingQr(input) {
  const url=createPairingLink(input);const scale=input.scale??4;
  if(!Number.isSafeInteger(scale)||scale<2||scale>12)throw new Error('Invalid QR scale');
  const qr=encode(url,{ecc:'M'}),border=4,size=qr.size+border*2,width=size*scale;
  if(width>2048)throw new Error('Invalid QR size');
  const rgba=new Uint8ClampedArray(width*width*4);rgba.fill(255);const path=[];
  for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(isDark(qr,x,y)) {
    path.push(`M${x+border},${y+border}h1v1h-1z`);
    for(let sy=0;sy<scale;sy++)for(let sx=0;sx<scale;sx++){const offset=(((y+border)*scale+sy)*width+(x+border)*scale+sx)*4;rgba[offset]=rgba[offset+1]=rgba[offset+2]=0;}
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${width}" height="${width}" role="img" aria-label="Public pairing link"><rect width="100%" height="100%" fill="#fff"/><path d="${path.join('')}" fill="#000"/></svg>`;
  return Object.freeze({url,svg,width,height:width,rgba});
}
export function decodePairingQr({rgba,width,height,...config}) {
  if(!(rgba instanceof Uint8ClampedArray)||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>2048||height>2048||rgba.length!==width*height*4)throw new Error('Invalid QR image');
  const decoded=decode({data:rgba,width,height});
  return decoded?parsePairingLink({...config,url:decoded.text}):null;
}
/** Call only after an explicit Scan action; browser camera consent remains required. */
export async function scanPairingCamera({video,now,signal,...config}) {
  if(!(video instanceof HTMLVideoElement)||typeof now!=='function')throw new Error('Invalid scanner');
  const combined=signal?AbortSignal.any([signal,AbortSignal.timeout(120000)]):AbortSignal.timeout(120000);
  combined.throwIfAborted();
  let camera;
  let abort;
  try {
    return await new Promise((resolve,reject)=>{
      abort=()=>reject(combined.reason);
      combined.addEventListener('abort',abort,{once:true});
      camera=start(video,text=>{
        // Ignore foreign, malformed and expired links before any admission or network IO.
        try {
          const room=parsePairingLink({...config,url:text,now:now()});
          if(room)resolve(room);
        } catch { /* keep scanning */ }
      },{interval:150,onError:reject});
    });
  } finally {
    combined.removeEventListener('abort',abort);
    camera?.stop();
  }
}
