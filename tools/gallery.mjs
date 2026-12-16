// Renders every pose of the hand model to a PNG grid (as seen in the mirrored camera view).
import fs from 'fs'; import path from 'path';
import { launch, root } from '../tests/browser.mjs';
const src = ['hand-model.js', 'render-hand.js'].map(f => fs.readFileSync(path.join(root, 'src', f), 'utf8')).join('\n');
const letters = (process.argv[2] || 'A,B,C,D,E,F,G,H,I,J,K,L,M,N,Ñ,O,P,Q,R,S,T,U,V,W,X,Y,Z').split(',');
const cell = +(process.argv[3] || 230), cols = +(process.argv[4] || 7), extra = process.argv[5] || '';
const out = process.argv[6] || 'shots/gallery.png';
const html = `<!doctype html><meta charset=utf-8><body style="margin:0;background:#1B1E57"><canvas id=c></canvas><script>${src}
const letters=${JSON.stringify(letters)}, cell=${cell}, cols=${cols};
const rows=Math.ceil(letters.length/cols); const c=document.getElementById('c'); c.width=cols*cell; c.height=rows*cell;
const ctx=c.getContext('2d'); const extra=${JSON.stringify(extra)};
letters.forEach((L,i)=>{ const x=(i%cols)*cell, y=Math.floor(i/cols)*cell;
  ctx.fillStyle='#FFFBF0'; ctx.fillRect(x+6,y+6,cell-12,cell-12);
  const er = extra ? extra.split('/').map(Number) : null;
  const h=buildHand(POSES[L], er?{extraRot:er}:{});
  drawGlove(ctx,h,{cx:x+cell/2,cy:y+cell*0.5,scale:cell*0.27,mirror:true});
  ctx.fillStyle='#14122B'; ctx.font='bold '+Math.round(cell*0.13)+'px sans-serif'; ctx.fillText(L,x+14,y+cell*0.17);
});
</script>`;
fs.writeFileSync(path.join(root, 'shots/gallery.html'), html);
const b = await launch();
const p = await b.newPage({ viewport: { width: cols * cell, height: Math.ceil(letters.length / cols) * cell } });
p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('pageerror:', e.message));
await p.goto('file://' + path.join(root, 'shots/gallery.html')); await p.waitForTimeout(300);
await p.screenshot({ path: path.join(root, out) }); await b.close(); console.log('ok', out);
