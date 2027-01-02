// Says which kinds of recording the web engine here can make, then uses the app's own "Say this" screen with the pretend microphone, and checks that it heard something.
// node rust/packaging/linux/test/recorder.mjs --app <test build of Kakueki> [--home <folder the sandbox can reach>] [--plain]
// --plain: this copy is known to make recordings it can't open, so the app has to use the plain sound.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { launch, signUp, wait } from '../../../test/drive.mjs';

const { values: o } = parseArgs({ options: { app: { type: 'string' }, home: { type: 'string', default: tmpdir() }, plain: { type: 'boolean' } } }), home = mkdtempSync(join(o.home, 'kakueki-recorder-')); let a;
try {
  a = await launch(o.app, home); await signUp(a);
  console.log(JSON.stringify(await a.js(`(async()=>{const s=await navigator.mediaDevices.getUserMedia({audio:true}),out={agent:navigator.userAgent};for(const t of ['','audio/mp4','audio/mp4;codecs=mp4a.40.2','audio/mp4;codecs=opus','audio/webm','audio/webm;codecs=opus','audio/ogg;codecs=opus'])out[t||'(nothing asked for)']=await new Promise(y=>{const says=t?MediaRecorder.isTypeSupported(t):'-';try{const r=new MediaRecorder(s,t?{mimeType:t}:{});let n=0;r.ondataavailable=e=>{n+=e.data.size};r.onstop=()=>y([says,r.mimeType,n+' bytes']);r.onerror=e=>y([says,'error '+(e.error?.message||'')]);r.start();setTimeout(()=>r.stop(),900);setTimeout(()=>y([says,'no answer']),6000)}catch(e){y([says,e.message])}});return out})()`), null, 1));
  await a.js(`(async()=>{const {sayThis}=await import('/speak.js'),{fill,$app,h}=await import('/core.js'),s=h('div'),f=h('div.foot');window.made=[];{const was=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...x){this.addEventListener('dataavailable',e=>{made.push([this.mimeType,e.data.size]);(window.bits??=[]).push(e.data)});return was.apply(this,x)}}
    window.top1=0;const was=AudioBuffer.prototype.copyToChannel;AudioBuffer.prototype.copyToChannel=function(x,...r){for(const v of x)top1=Math.max(top1,Math.abs(v));window.secs=x.length/this.sampleRate;return was.call(this,x,...r)};
    fill($app(),s,f);sayThis({text:'ねこがいます',kana:'ねこがいます',en:'There is a cat.'},{stage:s,foot:f,alive:()=>true,next(){},rest(){}});return 1})()`);
  await wait(300); await a.click('Say it'); const button = `[...document.querySelectorAll('button')].find(b=>b.textContent==='Hear yourself')`, said = `document.querySelector('.saymsg').textContent`;
  for (let i = 0; i < 150 && await a.js(`${button}.hidden`); i++) await wait(200);
  if (await a.js(`${button}.hidden`)) throw new Error('"Say this" kept nothing. It says: ' + await a.js(said));
  await a.js(`${button}.click(),1`); await wait(300); const kept = await a.js(`({made,top:top1,secs:window.secs,says:${said}})`);
  if (!(kept.top > .05 && kept.secs > 1)) throw new Error('"Say this" heard only silence: ' + JSON.stringify(kept));
  // The app falls back to the plain sound when it can't decode its own recording, so that would go unnoticed.
  if (kept.made.length) { const back = await a.js(`(async()=>{const {toPcm}=await import('/core.js'),x=await toPcm(new Blob(bits,{type:made[0][0]}));let top=0;for(const v of x)top=Math.max(top,Math.abs(v));return{secs:x.length/16000,top}})().catch(e=>({error:String(e)}))`); if (o.plain && back.error) console.log('--  the recording can\'t be decoded here, as expected, so the app used the plain sound'); else if (!(back.secs > 1 && back.top > .005)) throw new Error('The recording can\'t be decoded: ' + JSON.stringify(back)); else console.log(`ok  the recording can be decoded (${back.secs.toFixed(1)} seconds)`); }
  const verdict = await a.js(`document.querySelector('.verdict strong')?.textContent||${said}`); console.log('    "Say this" says: ' + verdict);
  console.log(`ok  "Say this" records and plays it back (${kept.secs.toFixed(1)} seconds, ${kept.made.map(([t, n]) => `${t}, ${n} bytes`).join('; ') || 'kept as plain sound, because nothing here can pack it'})`);
} catch (e) { console.error('FAILED: ' + e.stack + '\n' + (a?.said() || '')); process.exitCode = 1; }
finally { a?.kill(); await wait(300); rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); process.exit(); }
