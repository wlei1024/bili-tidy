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
      const rightItems = ['vip', 'message', 'dynamic', 'favorite', 'history', 'creation', 'upload'];
      const applySingle = id => {
        const settings = BiliTidy.normalize();
        for (const key in settings.nav) settings.nav[key] = key === id;
        for (const key in settings.search) settings.search[key] = false;
        style.textContent = BiliTidy.buildCSS(settings);
      };
      const applyAllNav = () => {
        const settings = BiliTidy.normalize();
        for (const key in settings.nav) settings.nav[key] = true;
        for (const key in settings.search) settings.search[key] = false;
        style.textContent = BiliTidy.buildCSS(settings);
      };

      // 1. Logged-in modern .right-entry__main (matching live Bilibili Vue 3 DOM)
      const rightFixture = document.createElement('div');
      rightFixture.className = 'bili-header';
      rightFixture.innerHTML = '<div class="right-entry"><div class="right-entry__main">'
        + '<div class="header-avatar-wrap right-entry__item" data-entry="avatar">'
        +   '<div class="v-popover-wrap">'
        +     '<div class="header-avatar-wrap--container">'
        +       '<a href="//space.bilibili.com/123" class="header-entry-mini"><img></a>'
        +       '<a href="//space.bilibili.com/123" class="header-entry-avatar"></a>'
        +     '</div>'
        +   '</div>'
        + '</div>'
        + '<div class="vip-entry right-entry__item" data-entry="vip"><a href="//account.bilibili.com/big" class="right-entry__item-trigger">vip</a></div>'
        + '<div class="overseas-vip-entry right-entry__item" data-entry="overseas-vip"><a href="//www.bilibili.tv" class="right-entry__item-trigger">overseas-vip</a></div>'
        + '<div class="v-popover-wrap message-entry right-entry__item" data-entry="message"><a class="right-entry__item-trigger" href="//message.bilibili.com">message</a></div>'
        + '<div class="v-popover-wrap dynamic-entry right-entry__item" data-entry="dynamic"><a class="right-entry__item-trigger" href="//t.bilibili.com/">dynamic</a></div>'
        + '<div class="v-popover-wrap favorite-entry right-entry__item" data-entry="favorite"><a class="right-entry__item-trigger" data-header-fav-entry="true" href="//space.bilibili.com/123/favlist">favorite</a></div>'
        + '<div class="v-popover-wrap history-entry right-entry__item" data-entry="history"><a class="right-entry__item-trigger" href="//www.bilibili.com/history">history</a></div>'
        + '<div class="right-entry__item" data-entry="creation"><a href="//member.bilibili.com/platform/home" class="right-entry__item-trigger">creation</a></div>'
        + '<div class="v-popover-wrap upload-entry is-zh right-entry__item right-upload-entry" data-entry="upload"><a href="//member.bilibili.com/platform/upload/video/frame" data-mod="top_bar" data-idx="upload">upload</a></div>'
        + '</div></div>';
      document.querySelector('#fixture').append(rightFixture);

      const avatar = rightFixture.querySelector('[data-entry="avatar"]');
      const favorite = rightFixture.querySelector('[data-entry="favorite"]');
      const historyEl = rightFixture.querySelector('[data-entry="history"]');
      const avatarWrap = avatar.querySelector('.v-popover-wrap');

      const verifyLoggedInRight = phase => {
        for (const id of rightItems) {
          applySingle(id);
          expect(getComputedStyle(avatar).display !== 'none', 'logged-in ' + phase + ': ' + id + ' keeps personal avatar visible');
          const target = rightFixture.querySelector('[data-entry="' + id + '"]');
          expect(getComputedStyle(target).display === 'none', 'logged-in ' + phase + ': ' + id + ' hides itself');
          if (id === 'vip') {
            const overseas = rightFixture.querySelector('[data-entry="overseas-vip"]');
            expect(getComputedStyle(overseas).display === 'none', 'logged-in ' + phase + ': vip hides overseas-vip-entry');
          }
          for (const other of rightItems.filter(key => key !== id)) {
            expect(getComputedStyle(rightFixture.querySelector('[data-entry="' + other + '"]')).display !== 'none', 'logged-in ' + phase + ': ' + id + ' preserves ' + other);
          }
        }
        for (const navItem of BiliTidy.navItems) {
          applySingle(navItem.id);
          expect(getComputedStyle(avatar).display !== 'none', 'logged-in ' + phase + ': nav ' + navItem.id + ' never hides avatar');
        }
        applyAllNav();
        expect(getComputedStyle(avatar).display !== 'none', 'logged-in ' + phase + ': enabling all 17 nav rules keeps avatar visible');
        style.textContent = '';
      };

      verifyLoggedInRight('before-hover');

      // Mount real popover contents on hover (retained via no-destroy="")
      const avatarPopover = document.createElement('div');
      avatarPopover.className = 'v-popover';
      avatarPopover.innerHTML = '<div class="v-popover-content avatar-popover"><div class="avatar-panel-popover">'
        + '<div class="vip-entry-containter"><div class="vip-entry-btn">vip</div></div>'
        + '<div class="links-item">'
        +   '<a href="https://account.bilibili.com/account/home" class="single-link-item">personal</a>'
        +   '<a href="https://member.bilibili.com/platform/upload-manager/article" class="single-link-item">upload-manager</a>'
        +   '<a href="https://show.bilibili.com/orderlist" class="single-link-item">orders</a>'
        +   '<a href="//space.bilibili.com/123/dynamic" class="single-link-item">dynamic</a>'
        + '</div></div></div>';
      avatarWrap.append(avatarPopover);

      const favPopover = document.createElement('div');
      favPopover.className = 'v-popover';
      favPopover.innerHTML = '<div class="v-popover-content header-favorite-popover"><div class="favorite-panel-popover">'
        + '<a href="https://t.bilibili.com/123">dyn</a><a href="https://member.bilibili.com/platform/home">creation</a>'
        + '</div></div>';
      favorite.append(favPopover);

      const histPopover = document.createElement('div');
      histPopover.className = 'v-popover';
      histPopover.innerHTML = '<div class="v-popover-content"><div class="history-panel-popover">'
        + '<a href="https://t.bilibili.com/456">dyn</a><a href="//message.bilibili.com/#/reply">msg</a><a data-idx="creation" href="//member.bilibili.com/platform/home">creation</a>'
        + '</div></div>';
      historyEl.append(histPopover);

      verifyLoggedInRight('after-hover');

      // 2. Logged-out modern .right-entry__main
      const unloginFixture = document.createElement('div');
      unloginFixture.className = 'bili-header';
      unloginFixture.innerHTML = '<div class="right-entry"><div class="right-entry__main">'
        + '<div class="v-popover-wrap right-entry__item" data-entry="unlogin-avatar"><div class="header-avatar-unlogin-inner">登录</div></div>'
        + '<div class="vip-entry right-entry__item" data-entry="vip"><a href="//account.bilibili.com/big" class="right-entry__item-trigger">vip</a></div>'
        + '<div class="v-popover-wrap right-entry__item" data-entry="message"><div data-mod="top_bar" data-idx="message" class="right-entry__item-trigger">msg</div></div>'
        + '<div class="v-popover-wrap right-entry__item" data-entry="dynamic"><div data-mod="top_bar" data-idx="dynamic" class="right-entry__item-trigger">dyn</div></div>'
        + '<div class="v-popover-wrap right-entry__item" data-entry="favorite"><div data-mod="top_bar" data-idx="fav" class="right-entry__item-trigger">fav</div></div>'
        + '<div class="v-popover-wrap right-entry__item" data-entry="history"><div data-mod="top_bar" data-idx="history" class="right-entry__item-trigger">hist</div></div>'
        + '<div class="right-entry__item" data-entry="creation"><div data-mod="top_bar" data-idx="creation" class="right-entry__item-trigger">creation</div></div>'
        + '<div class="v-popover-wrap upload-entry is-zh right-entry__item right-upload-entry" data-entry="upload"><div data-mod="top_bar" data-idx="upload">upload</div></div>'
        + '</div></div>';
      document.querySelector('#fixture').append(unloginFixture);
      const unloginAvatar = unloginFixture.querySelector('[data-entry="unlogin-avatar"]');
      for (const id of rightItems) {
        applySingle(id);
        expect(getComputedStyle(unloginAvatar).display !== 'none', 'logged-out: ' + id + ' keeps login avatar visible');
        expect(getComputedStyle(unloginFixture.querySelector('[data-entry="' + id + '"]')).display === 'none', 'logged-out: ' + id + ' hides itself');
        for (const other of rightItems.filter(key => key !== id)) {
          expect(getComputedStyle(unloginFixture.querySelector('[data-entry="' + other + '"]')).display !== 'none', 'logged-out: ' + id + ' preserves ' + other);
        }
      }
      for (const navItem of BiliTidy.navItems) {
        applySingle(navItem.id);
        expect(getComputedStyle(unloginAvatar).display !== 'none', 'logged-out: nav ' + navItem.id + ' keeps login avatar visible');
      }
      applyAllNav();
      expect(getComputedStyle(unloginAvatar).display !== 'none', 'logged-out: all 17 nav rules keep login avatar visible');
      style.textContent = '';

      // 3. Legacy right-entry without helper classes
      const legacyRightFixture = document.createElement('div');
      legacyRightFixture.className = 'bili-header';
      legacyRightFixture.innerHTML = '<div class="right-entry">'
        + '<div class="header-avatar-wrap right-entry__item" data-entry="avatar"><a href="//space.bilibili.com/123">avatar</a><div class="v-popover"><a href="//member.bilibili.com/platform/upload-manager/article">manage</a></div></div>'
        + '<div class="right-entry__item" data-entry="message"><a href="//message.bilibili.com">msg</a></div>'
        + '<div class="right-entry__item" data-entry="dynamic"><a href="//t.bilibili.com">dyn</a></div>'
        + '<div class="right-entry__item" data-entry="favorite"><a href="//space.bilibili.com/123/favlist">fav</a></div>'
        + '<div class="right-entry__item" data-entry="history"><a href="//www.bilibili.com/account/history">hist</a></div>'
        + '<div class="right-entry__item" data-entry="creation"><a href="//member.bilibili.com/platform/home">creation</a></div>'
        + '</div>';
      document.querySelector('#fixture').append(legacyRightFixture);
      const legacyAvatar = legacyRightFixture.querySelector('[data-entry="avatar"]');
      for (const id of ['message', 'dynamic', 'favorite', 'history', 'creation']) {
        applySingle(id);
        expect(getComputedStyle(legacyAvatar).display !== 'none', 'legacy right: ' + id + ' keeps avatar visible');
        expect(getComputedStyle(legacyRightFixture.querySelector('[data-entry="' + id + '"]')).display === 'none', 'legacy right: ' + id + ' hides itself');
        for (const other of ['message', 'dynamic', 'favorite', 'history', 'creation'].filter(key => key !== id)) {
          expect(getComputedStyle(legacyRightFixture.querySelector('[data-entry="' + other + '"]')).display !== 'none', 'legacy right: ' + id + ' preserves ' + other);
        }
      }

      // 4. Classic /c/* channel header (ul.left-entry + ul.right-entry, logged-in)
      const channelLoggedIn = document.createElement('div');
      channelLoggedIn.className = 'bili-header large-header';
      channelLoggedIn.innerHTML = '<ul class="left-entry">'
        + '<li data-entry="home"><a href="//www.bilibili.com" class="entry-title">首页</a></li>'
        + '<li class="v-popover-wrap" data-entry="home-alt"><a href="//www.bilibili.com" class="left-entry__title">首页</a></li>'
        + '</ul><ul class="right-entry">'
        + '<li class="v-popover-wrap header-avatar-wrap" data-entry="avatar">'
        +   '<div class="header-avatar-wrap--container"><a href="//space.bilibili.com/123" class="header-entry-mini"><img></a></div>'
        +   '<div class="v-popover"><div class="avatar-panel-popover"><a href="https://member.bilibili.com/platform/upload-manager/article">manage</a></div></div>'
        + '</li>'
        + '<div class="vip-wrap" data-entry="vip"><li class="v-popover-wrap"><a href="//account.bilibili.com/big" class="right-entry__outside right-entry--vip">vip</a></li></div>'
        + '<li class="v-popover-wrap right-entry__outside right-entry--message" data-entry="message"><a class="right-entry__outside" href="//message.bilibili.com">msg</a></li>'
        + '<li class="v-popover-wrap" data-entry="dynamic"><a class="right-entry__outside" href="//t.bilibili.com/">dyn</a></li>'
        + '<li class="v-popover-wrap" data-entry="favorite"><a class="right-entry__outside" data-header-fav-entry="true" href="//space.bilibili.com/123/favlist">fav</a><div class="v-popover"><a href="https://t.bilibili.com/1">dyn</a></div></li>'
        + '<li class="v-popover-wrap" data-entry="history"><a class="right-entry__outside" href="//www.bilibili.com/history">hist</a><div class="v-popover"><a href="//member.bilibili.com/platform/home">creation</a><a href="//message.bilibili.com/#/reply">msg</a></div></li>'
        + '<li class="right-entry-item" data-entry="creation"><a class="right-entry__outside" href="//member.bilibili.com/platform/home">creation</a></li>'
        + '<li class="right-entry-item right-entry-item--upload" data-entry="upload"></li>'
        + '</ul>';
      {
        const innerUpload = document.createElement('li');
        innerUpload.className = 'v-popover-wrap';
        innerUpload.innerHTML = '<a href="//member.bilibili.com/platform/upload/video/frame" data-idx="upload">upload</a>';
        channelLoggedIn.querySelector('[data-entry="upload"]').append(innerUpload);
      }
      document.querySelector('#fixture').append(channelLoggedIn);
      const chAvatar = channelLoggedIn.querySelector('[data-entry="avatar"]');
      applySingle('home');
      expect(getComputedStyle(channelLoggedIn.querySelector('[data-entry="home"]')).display === 'none', '/c/ logged-in: home (entry-title) hides itself');
      expect(getComputedStyle(channelLoggedIn.querySelector('[data-entry="home-alt"]')).display === 'none', '/c/ logged-in: home (left-entry__title) hides itself');
      for (const id of rightItems) {
        applySingle(id);
        expect(getComputedStyle(chAvatar).display !== 'none', '/c/ logged-in: ' + id + ' keeps avatar visible');
        expect(getComputedStyle(channelLoggedIn.querySelector('[data-entry="' + id + '"]')).display === 'none', '/c/ logged-in: ' + id + ' hides itself');
        for (const other of rightItems.filter(key => key !== id)) {
          expect(getComputedStyle(channelLoggedIn.querySelector('[data-entry="' + other + '"]')).display !== 'none', '/c/ logged-in: ' + id + ' preserves ' + other);
        }
      }
      applyAllNav();
      expect(getComputedStyle(chAvatar).display !== 'none', '/c/ logged-in: all 17 nav rules keep avatar visible');
      style.textContent = '';

      // 5. Classic /c/* channel header (ul.right-entry, logged-out)
      const channelLoggedOut = document.createElement('div');
      channelLoggedOut.className = 'bili-header large-header';
      channelLoggedOut.innerHTML = '<ul class="right-entry">'
        + '<li class="right-entry-item" data-entry="login"></li>'
        + '<li class="right-entry-item" data-entry="vip"><div class="vip-wrap"></div></li>'
        + '<li class="v-popover-wrap right-entry-item" data-entry="message"><div class="right-entry__outside" data-idx="message">msg</div></li>'
        + '<li class="v-popover-wrap right-entry-item" data-entry="dynamic"><div class="right-entry__outside" data-idx="dynamic">dyn</div></li>'
        + '<li class="v-popover-wrap right-entry-item" data-entry="favorite"><div class="right-entry__outside" data-idx="fav">fav</div></li>'
        + '<li class="v-popover-wrap right-entry-item" data-entry="history"><div class="right-entry__outside" data-idx="history">hist</div></li>'
        + '<li class="right-entry-item" data-entry="creation"><div class="right-entry__outside" data-idx="creation">creation</div></li>'
        + '<li class="right-entry-item right-entry-item--upload" data-entry="upload"></li>'
        + '</ul>';
      {
        const innerLogin = document.createElement('li');
        innerLogin.className = 'v-popover-wrap';
        innerLogin.innerHTML = '<div class="right-entry__outside go-login-btn">登录</div>';
        channelLoggedOut.querySelector('[data-entry="login"]').append(innerLogin);
        const innerVip = document.createElement('li');
        innerVip.className = 'v-popover-wrap';
        innerVip.innerHTML = '<a href="//account.bilibili.com/big">vip</a>';
        channelLoggedOut.querySelector('[data-entry="vip"] .vip-wrap').append(innerVip);
        const innerUploadOut = document.createElement('li');
        innerUploadOut.className = 'v-popover-wrap';
        innerUploadOut.innerHTML = '<div data-idx="upload">upload</div>';
        channelLoggedOut.querySelector('[data-entry="upload"]').append(innerUploadOut);
      }
      document.querySelector('#fixture').append(channelLoggedOut);
      const chLogin = channelLoggedOut.querySelector('[data-entry="login"]');
      for (const id of rightItems) {
        applySingle(id);
        expect(getComputedStyle(chLogin).display !== 'none', '/c/ logged-out: ' + id + ' keeps login button visible');
        expect(getComputedStyle(channelLoggedOut.querySelector('[data-entry="' + id + '"]')).display === 'none', '/c/ logged-out: ' + id + ' hides itself');
        for (const other of rightItems.filter(key => key !== id)) {
          expect(getComputedStyle(channelLoggedOut.querySelector('[data-entry="' + other + '"]')).display !== 'none', '/c/ logged-out: ' + id + ' preserves ' + other);
        }
      }
      applyAllNav();
      expect(getComputedStyle(chLogin).display !== 'none', '/c/ logged-out: all 17 nav rules keep login button visible');
      style.textContent = '';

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
    assert.ok(result.checks >= 520, 'Left, modern right, and /c/ classic navigation cases must execute');
    assert.deepEqual(result.failures, [], result.failures.join('\n'));
  } finally {
    try { fs.rmSync(temporary, {recursive:true,force:true,maxRetries:3,retryDelay:100}); } catch {}
  }
});
