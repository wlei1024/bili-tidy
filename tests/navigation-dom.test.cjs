const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const candidates = [
  process.env.BILI_TIDY_BROWSER,
  process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
  process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'),
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
];
const browser = candidates.find(candidate => candidate && fs.existsSync(candidate));

test('browser DOM: hover menu links cannot hide an unrelated top-level entry', {
  skip: browser ? false : 'Set BILI_TIDY_BROWSER to an Edge/Chromium executable to run DOM regressions',
  timeout: 30000
}, () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'bili-tidy-nav-'));
  // Cleanup is limited to the exact, freshly created temporary directory.
  assert.equal(path.dirname(path.resolve(temporary)), path.resolve(os.tmpdir()));
  try {
    const source = process.env.BILI_TIDY_RULES_FILE || path.join(__dirname, '../extension/rules.js');
    fs.copyFileSync(source, path.join(temporary, 'rules.js'));
    fs.writeFileSync(path.join(temporary, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><script src="rules.js"></script></head><body><main id="fixture"></main><pre id="result">pending</pre><script>
      const failures = [];
      let checks = 0;
      const expect = (condition, message) => {checks++; if (!condition) failures.push(message);};
      const style = document.createElement('style');
      document.head.append(style);
      const urls = {anime:'//www.bilibili.com/anime/',live:'//live.bilibili.com',game:'//game.bilibili.com/platform',shop:'//show.bilibili.com/platform/home.html',manga:'//manga.bilibili.com',match:'//www.bilibili.com/match/home/',download:'//app.bilibili.com/'};
      const item = (id, mode, href, classes = '') => {
        const trigger = '<a class="left-entry__item-trigger" href="' + href + '">' + (id==='home' ? '<svg width="18" height="18"></svg><i class="bilifont bili-icon_dingdao_zhuzhan"></i>' : '') + id + '</a>';
        const content = id==='game' && mode==='modern' ? '<div class="game-entry-popover-wrap">'+trigger+'</div>' : trigger;
        const tag = mode==='list' ? 'li' : 'div';
        const className = mode==='legacy' ? 'nav-link-item' : mode==='list' ? '' : 'left-entry__item';
        return '<'+tag+' data-entry="'+id+'" class="'+className+' '+classes+'">'+content+'</'+tag+'>';
      };
      for (const mode of ['modern','list','legacy']) {
        const fixture = document.querySelector('#fixture');
        fixture.innerHTML = '<div class="'+(mode==='legacy'?'international-header':'bili-header')+'"><div class="left-entry">'+item('home',mode,'//www.bilibili.com','home-page-panel-entry')+Object.entries(urls).map(([id,href])=>item(id,mode,href)).join('')+'</div></div>';
        const home = fixture.querySelector('[data-entry="home"]');
        const apply = id => {
          const settings=BiliTidy.normalize();
          for(const key in settings.nav) settings.nav[key]=key===id;
          for(const key in settings.search) settings.search[key]=false;
          style.textContent=BiliTidy.buildCSS(settings);
        };
        apply('live');
        expect(getComputedStyle(home).display!=='none',mode+': home visible before hover');
        // Bilibili mounts these links inside the home popover only after hover.
        home.addEventListener('mouseenter',()=>{
          const panel=document.createElement('div'); panel.className='v-popover';
          panel.innerHTML='<div class="v-popover-content">'+Object.entries(urls).map(([id,href])=>'<a class="channel-panel__item" href="'+href+'">'+id+'</a>').join('')+'<a class="loc-entry" href="//www.bilibili.com/blackboard/example">promotion</a></div>';
          home.append(panel);
        },{once:true});
        home.dispatchEvent(new MouseEvent('mouseenter'));
        expect(getComputedStyle(home).display!=='none',mode+': home stays visible after hover with live blocked');
        expect(home.querySelector('svg').getClientRects().length>0,mode+': home logo stays visible');
        for(const id of Object.keys(urls)) {
          apply(id);
          expect(getComputedStyle(home).display!=='none',mode+': '+id+' does not hide home through its submenu');
          expect(getComputedStyle(fixture.querySelector('[data-entry="'+id+'"]')).display==='none',mode+': '+id+' top-level entry is hidden');
          for(const other of Object.keys(urls).filter(key=>key!==id)) expect(getComputedStyle(fixture.querySelector('[data-entry="'+other+'"]')).display!=='none',mode+': '+id+' preserves '+other);
        }
        apply('promotion');
        expect(getComputedStyle(home).display!=='none',mode+': submenu promotion does not hide home');
        apply('home');
        expect(getComputedStyle(home).display==='none',mode+': explicit home switch hides home');
        style.textContent='';
        expect(getComputedStyle(home).display!=='none',mode+': disabling rules restores home');
        if(mode==='modern') {
          home.classList.replace('home-page-panel-entry','home-page-entry');
          apply('home');
          expect(getComputedStyle(home).display==='none','homepage variant obeys explicit home switch');
        }
      }
      document.querySelector('#result').textContent=JSON.stringify({checks,failures});
    </script></body></html>`);
    const html = execFileSync(browser, [
      '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--disable-background-networking',
      `--user-data-dir=${path.join(temporary, 'profile')}`, '--dump-dom',
      require('node:url').pathToFileURL(path.join(temporary, 'index.html')).href
    ], {encoding:'utf8',timeout:25000,maxBuffer:2*1024*1024,windowsHide:true,stdio:['ignore','pipe','ignore']});
    const match = html.match(/<pre id="result">([^<]+)<\/pre>/);
    assert.ok(match, 'Browser must return the DOM regression result');
    const result = JSON.parse(match[1]);
    assert.ok(result.checks >= 180, 'Modern and legacy navigation cases must execute');
    assert.deepEqual(result.failures, [], result.failures.join('\n'));
  } finally {
    fs.rmSync(temporary, {recursive:true,force:true,maxRetries:3,retryDelay:100});
  }
});
