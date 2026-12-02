import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,readdir,symlink,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createAppServer} from '../../scripts/serve.mjs';
import {build} from '../../scripts/build.mjs';

const root=fileURLToPath(new URL('../../dist/',import.meta.url));
test('the homepage-aligned shell is publicly served as exact CSS bytes, including its versioned URL',async()=>{
 const server=createAppServer(root, {built:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const url=`http://127.0.0.1:${server.address().port}/experiment-showcase.css?v=home-aligned-v1`,response=await fetch(url);
  assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/text\/css/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(join(root,'experiment-showcase.css')));
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('the three-cat header sprite is available to every page as a compact local PNG',async()=>{
 const server=createAppServer(root, {built:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  const asset=await fetch(base+'/studio-brand-cats.png');
  assert.equal(asset.status,200);
  assert.equal(asset.headers.get('content-type'),'image/png');
  const bytes=Buffer.from(await asset.arrayBuffer());
  assert.equal(bytes.toString('ascii',1,4),'PNG');
  assert.ok(bytes.length<32*1024,'the shared header does not load full-size cat illustrations');
  for(const page of (await readdir(root)).filter(name=>name.endsWith('.html'))){
   const html=await(await fetch(base+'/'+page)).text();
   assert.match(html,/href="\.\/navigation\.css\?v=three-cat-brand-v1"/,page);
  }
  const css=await(await fetch(base+'/navigation.css?v=three-cat-brand-v1')).text();
  assert.match(css,/url\(['"]?\.\/studio-brand-cats\.png['"]?\)/);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('changed legacy neural entry modules have fresh request URLs and still serve exact JavaScript bytes',async()=>{
 const server=createAppServer(root, {built:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base=`http://127.0.0.1:${server.address().port}`,html=await(await fetch(base+'/neural.html')).text();
  const sources=[...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(match=>new URL(match[1],base+'/neural.html'));
  for(const name of ['neural.mjs','neural-lesson-ui.mjs']){
   const url=sources.find(source=>source.pathname==='/'+name);assert.ok(url,`${name} is loaded`);
   assert.ok(url.searchParams.get('v'),`${name} must not reuse the previously cached entry URL`);
   const response=await fetch(url);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/javascript/);
   assert.deepEqual(Buffer.from(await response.arrayBuffer()),await readFile(join(root,name)));
  }
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('decorative mining orbits are clipped without a programmatically scrollable game board',async()=>{
 const css=await readFile(join(root,'mining.css'),'utf8');
 assert.match(css,/\.starfield\{[^}]*overflow:clip/);
});
const files=['app.mjs','core.mjs','data.mjs','evolution-core.mjs','evolution.css','evolution.html','evolution.mjs','firefly-core.mjs','firefly.css','firefly.html','firefly.mjs','index.html','mining-core.mjs','mining.css','mining.html','mining.mjs','navigation.css','navigation.mjs','neural-core.mjs','neural.css','neural.html','neural.mjs','pathfinding-core.mjs','pathfinding.css','pathfinding.html','pathfinding.mjs','pixel-core.mjs','pixel.css','pixel.html','pixel.mjs','sand-core.mjs','sand.css','sand.html','sand.mjs','style.css'];
files.push('neural-lesson.mjs','neural-lesson-ui.mjs','neural-lesson.css');
files.push('pathfinding-cats.mjs','pathfinding-cats-ui.mjs','pathfinding-cats.css');
files.push('pathfinding-challenge.mjs','pathfinding-challenge-ui.mjs','pathfinding-challenge.css');
files.push('neural-step.mjs','neural-step-view.mjs');
files.push('neural-field.mjs');
files.push('neural-guide.mjs','neural-guide-ui.mjs','neural-guide-view.mjs','neural-guide.css');
files.push('neural-cat-lesson.mjs','neural-cat-lesson-ui.mjs','neural-cat-lesson.css',
 'neural-cat-01.jpg','neural-cat-02.jpg','neural-cat-03.jpg','neural-cat-04.jpg',
 'neural-cat-05.jpg','neural-cat-06.jpg','neural-cat-07.jpg','neural-cat-08.jpg');
files.push('neural-cat-coach.mjs','neural-cat-coach-ui.mjs');
files.push('neural-cat-quick-ui.mjs');
files.push('neural-cat-09.jpg','neural-cat-10.jpg','neural-cat-11.jpg','neural-cat-12.jpg',
 'neural-cat-13.jpg','neural-cat-14.jpg','neural-cat-15.jpg','neural-cat-16.jpg',
 'neural-cat-17.jpg','neural-cat-18.jpg','neural-cat-19.jpg','neural-cat-20.jpg');
files.push('neural-gradient.mjs','neural-gradient-ui.mjs');
files.push('neural-residual-core.mjs','neural-residual.mjs','neural-residual-ui.mjs','neural-residual-view.mjs','neural-residual.css');
files.push('neural-generalization.mjs','neural-generalization-ui.mjs','neural-generalization-view.mjs','neural-generalization.css');
files.push('space-theme.css','experiment-showcase.css');
files.push('learn.html','learning-route.mjs','learning-route-ui.mjs','learning-route.css','learning-route-trials.mjs','learning-route-return.mjs','learning-route-return-ui.mjs');
files.push('learning-tool.mjs','learning-tool-manifest.json','AI_USAGE.md');
files.push('genai-handoff.mjs','bayes-tool.mjs');
files.push('agent-last-result.mjs');
files.push('agent-mission.html','agent-mission.css','agent-mission.mjs','agent-tool.mjs');
files.push('agent-reroute.html','agent-reroute.css','agent-reroute-ui.mjs','agent-reroute-tool.mjs');
files.push('agent-frames.html','agent-frames.css','agent-frames-ui.mjs','agent-frames-tool.mjs');
files.push('Silkscreen-Regular.ttf','Silkscreen-OFL.txt');
files.push('pixel-recipient.mjs','pixel-recipient-ui.mjs','pixel-recipient.css');
files.push('pixel-code.mjs','pixel-code-ui.mjs','pixel-code.css');
files.push('pixel-delivery.mjs');
files.push('pixel-tool.mjs','pixel-tool-ui.mjs');
files.push('sand-lesson.mjs','sand-lesson-ui.mjs');
files.push('mining-shared-evidence.mjs','mining-shared-ui.mjs');
files.push('mining-bayes.mjs','mining-bayes-ui.mjs','mining-bayes.css');
files.push('distributions.html','distributions.css','distributions.mjs','distributions-core.mjs');
files.push('feedback-story.mjs','feedback-story-ui.mjs','feedback-story.css');
files.push('feedback-prediction-ui.mjs');
files.push('seat-lesson.mjs','seat-lesson-ui.mjs','seat-lesson.css');
files.push('recommendation-cards.mjs');
files.push('evolution-birth.mjs','local-drafts.mjs','world-model.html','world-model.css','world-model.mjs','world-model-core.mjs','world-model-environment.mjs','world-model-session.mjs','world-model-lesson.mjs');
files.push('world-model-planning.mjs');
files.push('sand-history.mjs');
files.push('sand-bowl.mjs');
files.push('firefly-beat.mjs','firefly-beat-ui.mjs','firefly-beat.css');
files.push('rsi.html','rsi.css','rsi.mjs','rsi-core.mjs','rsi-session.mjs');files.push('recommendation.html','home.css','home.mjs','home-core.mjs','home-preview-sand.jpg','home-preview-neural.jpg','home-preview-recommendation.jpg','home-preview-pathfinding.jpg','home-preview-firefly.jpg','home-preview-evolution.jpg','home-preview-mining.jpg','home-preview-pixel.jpg','home-preview-world-model.jpg','home-preview-rsi.jpg');
files.push('cat-album.html','cat-album.css','cat-album.mjs','cat-album-cover.jpg','cat-comic-substitute.jpg','cat-comic-boss.jpg','cat-comic-warmth.jpg');
files.push(
 'cat-album-standby-sound.html',
 'cat-album-third-exit.html',
 'cat-album-blanket-move.html',
 'cat-album-window-audience.html',
 'cat-album-open-is-enough.html',
 'cat-album-dont-throw.html',
 'cat-album-expression-check.html',
 'cat-album-grooming-service.html',
 'cat-album-squeeze-in.html',
 'cat-album-models-ready.html',
 'cat-album-same-destination.html',
 'cat-album-tail-please.html',
 'cat-album-on-time.html',
 'cat-album-all-innocent.html',
 'cat-album-got-it.html',
 'cat-album-air-burial.html',
 'cat-album-photo-retake.html',
 'cat-album-bedroom-edition.html',
 'cat-album-evening-show.html',
 'cat-album-last-bite.html',
 'cat-album-new-bed.html',
 'cat-album-substitute.html',
 'cat-album-boss.html',
 'cat-album-warmth.html',
);
files.push('cat-album-episodes.mjs',
 'cat-comic-standby-sound.jpg','cat-comic-third-exit.jpg','cat-comic-blanket-move.jpg',
 'cat-comic-window-audience.jpg','cat-comic-open-is-enough.jpg','cat-comic-dont-throw.jpg',
 'cat-comic-expression-check.jpg','cat-comic-grooming-service.jpg','cat-comic-squeeze-in.jpg',
 'cat-comic-models-ready.jpg','cat-comic-same-destination.jpg','cat-comic-tail-please.jpg',
 'cat-comic-on-time.jpg','cat-comic-all-innocent.jpg','cat-comic-got-it.jpg',
 'cat-comic-air-burial.jpg','cat-comic-photo-retake.jpg','cat-comic-bedroom-edition.jpg',
 'cat-comic-evening-show.jpg','cat-comic-last-bite.jpg','cat-comic-new-bed.jpg',
);
files.push('studio-cat-assets.mjs','studio-brand-cats.png',
 'studio-heim-portrait.png','studio-heim-idle.png','studio-heim-run.png',
 'studio-bobby-portrait.png','studio-bobby-idle.png','studio-bobby-run.png',
 'studio-chouchou-portrait.png','studio-chouchou-idle.png','studio-chouchou-run.png');
files.sort();
test('server serves only runtime assets with correct types, headers and methods',async()=>{
 const server=createAppServer(root, {built:true});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  const home=await fetch(base+'/?v=test');assert.equal(home.status,200);assert.match(await home.text(),/算法游乐场/);
  assert.match(home.headers.get('content-type'),/text\/html/);assert.equal(home.headers.get('x-content-type-options'),'nosniff');
  const module=await fetch(base+'/core.mjs');assert.match(module.headers.get('content-type'),/javascript/);
  const font=await fetch(base+'/Silkscreen-Regular.ttf');
  assert.equal(font.status,200,'pixel font must be available without a third-party request');
  assert.match(font.headers.get('content-type'),/font\/ttf/);
  assert.match(home.headers.get('content-security-policy'),/font-src 'self'/);
  for(const file of files){const asset=await fetch(base+'/'+file);assert.equal(asset.status,200,file);assert.deepEqual(Buffer.from(await asset.arrayBuffer()),await readFile(join(root,file)));}
  const head=await fetch(base+'/style.css',{method:'HEAD'});assert.equal(head.status,200);assert.equal(await head.text(),'');
  assert.equal((await fetch(base+'/index.html',{method:'POST'})).status,405);
  for(const path of ['/package.json','/docs/spec.md','/.git/config','/%2e%2e%2fpackage.json','/%252e%252e/package.json','/%zz'])assert.equal((await fetch(base+path)).status,404,path);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('paired preview can read only public teaching modules from exact owned or loopback origins',async()=>{
 const server=createAppServer(root, {built:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const origin of ['https://haimuhaimu.github.io','http://127.0.0.1:3102','http://localhost:1024']){
   const response=await fetch(base+'/learning-route-trials.mjs',{headers:{Origin:origin}});
   assert.equal(response.status,200);assert.equal(response.headers.get('access-control-allow-origin'),origin);
   assert.equal(response.headers.get('vary'),'Origin');assert.equal(response.headers.get('access-control-allow-credentials'),null);
   assert.match(response.headers.get('content-security-policy'),/connect-src 'none'/);
  }
  for(const origin of ['null','https://evil.example','https://haimuhaimu.github.io.evil.example','https://user@haimuhaimu.github.io','https://haimuhaimu.github.io/','http://127.0.0.1:80','http://localhost:3102/path','http://127.0.0.1:003102']){
   const response=await fetch(base+'/learning-tool.mjs',{headers:{Origin:origin}});
   assert.equal(response.status,200);assert.equal(response.headers.get('access-control-allow-origin'),null,origin);assert.equal(response.headers.get('vary'),'Origin');
  }
  for(const path of ['/learn.html','/learning-route.css','/package.json','/not-allowed.mjs']){
   const response=await fetch(base+path,{headers:{Origin:'http://127.0.0.1:3102'}});
   assert.equal(response.headers.get('access-control-allow-origin'),null,path);
  }
  const head=await fetch(base+'/learning-route-trials.mjs',{method:'HEAD',headers:{Origin:'http://127.0.0.1:3102'}});
  assert.equal(head.headers.get('access-control-allow-origin'),'http://127.0.0.1:3102');assert.equal(await head.text(),'');
  const post=await fetch(base+'/learning-route-trials.mjs',{method:'POST',headers:{Origin:'http://127.0.0.1:3102'}});
  assert.equal(post.status,405);assert.equal(post.headers.get('access-control-allow-origin'),null);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
test('independent builds ship all experiments and runtime files with byte-for-byte consistency',async()=>{
 const out=await mkdtemp(join(tmpdir(),'algorithm-build-'));
 try{
  const result=await build(undefined,out);assert.deepEqual(result.sort(),files);
  assert.deepEqual((await readdir(out)).sort(),files);
  for(const file of files)assert.deepEqual(await readFile(join(out,file)),await readFile(join(root,file)));
 }finally{await rm(out,{recursive:true,force:true});}
});
test('server rejects runtime-name symlinks outside its root',async()=>{
 const outside=await mkdtemp(join(tmpdir(),'algorithm-outside-')),inside=await mkdtemp(join(tmpdir(),'algorithm-inside-'));
 await writeFile(join(outside,'private.txt'),'PRIVATE');await symlink(join(outside,'private.txt'),join(inside,'index.html'));
 const server=createAppServer(inside, {built:true});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{assert.equal((await fetch(`http://127.0.0.1:${server.address().port}/`)).status,404);}
 finally{await new Promise(resolve=>server.close(resolve));await rm(outside,{recursive:true,force:true});await rm(inside,{recursive:true,force:true});}
});
test('build refuses unrelated files and output symlinks without deleting them',async()=>{
 const out=await mkdtemp(join(tmpdir(),'algorithm-guard-'));
 try{
  await writeFile(join(out,'keep.txt'),'KEEP');
  await assert.rejects(build(undefined,out),/unexpected/);
  assert.equal(await readFile(join(out,'keep.txt'),'utf8'),'KEEP');
  await rm(join(out,'keep.txt'));
  await symlink(join(root,'index.html'),join(out,'index.html'));
  await assert.rejects(build(undefined,out),/regular/);
 }finally{await rm(out,{recursive:true,force:true});}
});
test('secondary text has readable contrast on each light and dark surface',async()=>{
 const css=await readFile(join(root,'style.css'),'utf8');
 const luminance=hex=>{const c=hex.match(/\w\w/g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];};
 for(const declaration of css.match(/:root(?:\[data-theme=dark\])?\{[^}]+\}/g)){
  const color=key=>luminance(declaration.match(new RegExp(`--${key}:#([0-9a-f]{6})`))[1]);
  for(const key of ['paper','surface','soft']){
   const a=color('muted'),b=color(key),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   assert.ok(ratio>=4.5,`${key} contrast ${ratio.toFixed(2)} must reach 4.5`);
  }
 }
});
