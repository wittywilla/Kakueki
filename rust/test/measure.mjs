// Start time and memory on a Mac, side by side: node rust/test/measure.mjs --app <trial test build, release> --electron <packaged Electron program>
// Start: from starting the program to the page's first paint, with an account already there. Memory: what macOS says the app and all its helpers use ("footprint", as Activity Monitor shows), on the map and after nine screens.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import * as electron from '../../desktop/test/drive.mjs';
import { launch, signUp, wait } from './drive.mjs';
const { values: o } = parseArgs({ options: { app: { type: 'string' }, electron: { type: 'string' }, runs: { type: 'string', default: '7' } } }), dir = mkdtempSync(join(tmpdir(), 'kakueki-measure-')), reader = join(dir, 'reader');
// The web engine's helpers on a Mac aren't the app's children. They're the WebKit processes that began after the app and that the system puts under the same responsible program.
writeFileSync(reader + '.c', `#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <libproc.h>
#include <sys/resource.h>
extern pid_t responsibility_get_pid_responsible_for_pid(pid_t);
static unsigned long long began(pid_t p){struct proc_bsdinfo b;return proc_pidinfo(p,PROC_PIDTBSDINFO,0,&b,sizeof b)>0?b.pbi_start_tvsec*1000000ULL+b.pbi_start_tvusec:0;}
static int child(pid_t q,pid_t r){for(int k=0;q>1&&k<9;k++){struct proc_bsdshortinfo b;if(q==r)return 1;if(proc_pidinfo(q,PROC_PIDT_SHORTBSDINFO,0,&b,sizeof b)<=0)return 0;q=b.pbsi_ppid;}return 0;}
int main(int c,char**v){pid_t r=atoi(v[1]),top=responsibility_get_pid_responsible_for_pid(r),p[9000];int n=proc_listallpids(p,sizeof p);for(int i=0;i<n;i++){char s[4096]="";proc_pidpath(p[i],s,sizeof s);int web=strstr(s,"com.apple.WebKit.")&&began(p[i])>=began(r)&&responsibility_get_pid_responsible_for_pid(p[i])==top;if(!web&&!child(p[i],r))continue;struct rusage_info_v4 u;char*f=strrchr(s,'/');if(!proc_pid_rusage(p[i],RUSAGE_INFO_V4,(void*)&u))printf("%.1f\\t%s\\n",u.ri_phys_footprint/1048576.,f?f+1:s);}}`);
execFileSync('cc', [reader + '.c', '-o', reader]);
const memory = async a => { const rows = execFileSync(reader, [String(a.kid.pid)], { encoding: 'utf8' }).trim().split('\n').map(r => r.split('\t')); return { page: await a.js('document.visibilityState'), total: Math.round(rows.reduce((n, r) => n + +r[0], 0)), parts: rows.map(r => r[1] + ' ' + Math.round(r[0])).join(', ') }; };
const open = { trial: () => launch(resolve(o.app), join(dir, 'trial')), electron: () => electron.launch(resolve(o.electron), ['--user-data-dir=' + join(dir, 'electron')]) };
const middle = l => [...l].sort((x, y) => x - y)[l.length >> 1], starts = { trial: [], electron: [] };
for (const [n, p] of [['trial', o.app], ['electron', o.electron]]) if (!p) { delete open[n]; delete starts[n]; } // either can be left out
let a; try {
  for (const n in open) { a = await open[n](); await signUp(a); await wait(1500); await a.close(); }
  for (let i = 0; i < +o.runs; i++) for (const n in open) {
    const t = Date.now(); a = await open[n](); for (let k = 0; k < 100 && !await a.js('document.body?.innerText.length>40').catch(() => 0); k++) await wait(50); starts[n].push(Math.round(await a.js(`(async()=>{for(let i=0;i<50;i++){const p=performance.getEntriesByName('first-contentful-paint')[0];if(p)return performance.timeOrigin+p.startTime;await new Promise(r=>setTimeout(r,100))}return NaN})()`) - t));
    if (i === +o.runs - 1) { await wait(6000); console.log(n, 'on the map', JSON.stringify(await memory(a))); for (const h of ['#/read', '#/play', '#/tests', '#/card', '#/settings', '#/manga/pudding', '#/progress', '#/']) { await a.js(`(location.hash='${h}',1)`); await wait(700); } await wait(4000); console.log(n, 'after nine screens', JSON.stringify(await memory(a))); await wait(20000); console.log(n, 'and 20 seconds later', JSON.stringify(await memory(a))); }
    await a.close(); await wait(300);
  }
  for (const n in starts) console.log(n, 'first paint, ms:', starts[n].join(' '), '; middle', middle(starts[n]));
} catch (e) { console.error(e.stack); process.exitCode = 1; } finally { a?.kill(); await wait(300); rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); process.exit(); }
