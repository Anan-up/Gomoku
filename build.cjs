// node build.cjs — build and verify both archives from the same runtime files.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const JSZip = require('jszip');
const version = 'v' + require('./package.json').version.replace(/\.0$/, '');
const out = path.join(__dirname, 'dist');
const read = file => fs.readFileSync(path.join(__dirname, file === 'LICENSE.txt' ? 'LICENSE' : file));
const audio = ['assets/bgm.mp3', 'assets/audio/undo.mp3', 'assets/audio/end-laugh.mp3'];
const stills = Array.from({length:17}, (_,i) =>
  'walls/bg' + String(i+1).padStart(2, '0') + (i === 3 ? '.webp' : '.jpg'));
const motion = ['portrait','landscape'].flatMap(dir =>
  ['mp4','jpg'].map(ext => 'assets/video/' + dir + '.' + ext));
const images = [
  'cat1.webp', 'cat2.webp', 'island.webp', 'bloom.webp', 'aurora.webp',
  'assets/avatar-ai.png', 'walls/thumbs.webp', ...stills, ...motion
];
const files = [
  'index.html', 'game.css', 'glass.css', 'board.js', 'wallpaper.js', 'engine.js',
  'brain.js', 'toy.js', 'game.js', 'LICENSE.txt', ...images, ...audio
];
const types = {webp:'image/webp', jpg:'image/jpeg', png:'image/png', mp3:'audio/mpeg', mp4:'video/mp4'};
const media = file => 'data:' + types[file.split('.').pop()] + ';base64,' + read(file).toString('base64');

// Offline play uses a Blob worker and never loads the host SDK.
function standalone(){
  const embedded = Object.fromEntries(images.map(f => [f, media(f)]));
  let html = read('index.html').toString()
    .replace(/<script>[\s\S]*?<\/script>/, '')
    .replace(/<link rel="stylesheet" href="\.\/(.+?\.css)">/g, (_,f) => '<style>' + read(f) + '</style>')
    .replace(/<script src="\.\/(.+?\.js)"><\/script>/g, (_,f) => '<script>\n' + read(f) + '\n</script>')
    .replace('href="./cat1.webp"', () => 'href="' + embedded['cat1.webp'] + '"');
  for (const f of audio) html = html.replace('./' + f, () => media(f));
  html = html.replace('<head>', () => '<head>\n<!-- ' + read('LICENSE.txt') +
    ' -->\n<script>window.embeddedFiles=' + JSON.stringify(embedded) + '</script>');
  assert(!/src="\.\/|href="\.\/|https?:\/\//.test(html), 'Offline HTML still references an external asset');
  return Buffer.from(html);
}

async function archive(name, entries){
  const zip = new JSZip();
  for (const [file, contents] of entries) {
    zip.file(file, contents, {createFolders:false, date:new Date('1980-01-01T00:00:00Z')});
  }
  const bytes = await zip.generateAsync({type:'nodebuffer', compression:'DEFLATE', compressionOptions:{level:9}});
  const unpacked = await JSZip.loadAsync(bytes, {checkCRC32:true});
  assert.equal(Object.keys(unpacked.files).length, entries.length);
  for (const [f, data] of entries) assert.deepEqual(await unpacked.file(f).async('nodebuffer'), data);
  if (name.includes('Toy')) assert(bytes.length < 50_000_000, 'Toy ZIP exceeds the 50 MB limit');
  fs.writeFileSync(path.join(out, name), bytes);
  console.log(name, bytes.length, 'bytes');
}

async function build(){
  fs.mkdirSync(out, {recursive:true});
  const runtime = files.map(f => [f,read(f)]);
  for (const [f, contents] of runtime) {
    if (!/\.(js|html|css)$/.test(f)) continue;
    const source = contents.toString();
    assert(!/submitScore|getRankList|getMyRank|CloudStorage|star_isle_v1|hintMove/.test(source), f);
    for (const ref of source.matchAll(/https?:\/\/[^'"]+/g)) {
      assert.equal(ref[0], 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js', f);
    }
  }
  await archive('Gomoku-Toy-' + version + '.zip', runtime);
  await archive('Gomoku-' + version + '.zip', [
    ['gomoku.html', standalone()], ['LICENSE.txt',read('LICENSE.txt')]
  ]);
}
build().catch(error => { console.error(error); process.exitCode = 1; });
