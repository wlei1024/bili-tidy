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

test('browser DOM: homepage carousel autoplay stops by default, blocks mouseleave resume, keeps manual controls, and toggles live', {
  skip: browser ? false : 'Set BILI_TIDY_BROWSER to an Edge/Chromium executable to run DOM regressions',
  timeout: 30000
}, () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'bili-tidy-carousel-'));
  assert.equal(path.dirname(path.resolve(temporary)), path.resolve(os.tmpdir()));
  try {
    fs.copyFileSync(path.join(__dirname, '../extension/rules.js'), path.join(temporary, 'rules.js'));
    fs.copyFileSync(path.join(__dirname, '../extension/content.js'), path.join(temporary, 'content.js'));
    fs.writeFileSync(path.join(temporary, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><script>
      const listeners = [];
      let stored = null;
      window.chrome = {
        storage: {
          local: {
            async get() { return stored ? {[BiliTidy.key]: stored} : {}; }
          },
          onChanged: {
            addListener(fn) { listeners.push(fn); }
          }
        }
      };
      window.__setSettings = next => {
        const oldValue = stored;
        stored = next;
        for (const fn of listeners) fn({[BiliTidy.key]: {oldValue, newValue: next}}, 'local');
      };
    </script><script src="rules.js"></script><script src="content.js"></script></head><body>
      <div class="recommended-swipe">
        <div class="vui_carousel">
          <div class="vui_carousel__slides"></div>
          <div class="carousel-dots">
            <button data-dot="0">0</button>
            <button data-dot="1">1</button>
            <button data-dot="2">2</button>
          </div>
          <div class="carousel-arrows">
            <button id="prev">&lt;</button>
            <button id="next">&gt;</button>
          </div>
        </div>
      </div>
      <pre id="result">pending</pre>
      <script>
        (async () => {
          const wait = ms => new Promise(r => setTimeout(r, ms));
          const carousel = document.querySelector('.recommended-swipe .vui_carousel');
          const total = 3;
          let index = 0;
          let ticks = 0;
          let timer = null;
          const stopTimer = () => { if (timer !== null) { clearInterval(timer); timer = null; } };
          const startTimer = () => { stopTimer(); timer = setInterval(() => { ticks++; index = (index + 1) % total; }, 120); };
          carousel.addEventListener('mouseenter', stopTimer);
          carousel.addEventListener('mouseleave', startTimer);
          document.querySelector('#prev').addEventListener('click', () => { index = (index + total - 1) % total; });
          document.querySelector('#next').addEventListener('click', () => { index = (index + 1) % total; });
          document.querySelectorAll('[data-dot]').forEach(btn => btn.addEventListener('click', () => { index = Number(btn.dataset.dot); }));
          // Simulate Vue mounting and starting autoplay immediately after DOMContentLoaded.
          startTimer();

          const failures = [];
          let checks = 0;
          const expect = (cond, msg) => { checks++; if (!cond) failures.push(msg); };

          await wait(450);
          expect(index === 0, 'default setting pauses autoplay (got index=' + index + ')');

          carousel.dispatchEvent(new MouseEvent('mouseenter', {bubbles: false}));
          carousel.dispatchEvent(new MouseEvent('mouseleave', {bubbles: false}));
          await wait(400);
          expect(index === 0, 'mouseleave does not restart autoplay while paused (got index=' + index + ')');

          document.querySelector('#next').click();
          expect(index === 1, 'manual next switches to slide 1');
          await wait(400);
          expect(index === 1, 'autoplay stays stopped after manual next');

          document.querySelector('#prev').click();
          expect(index === 0, 'manual prev switches back to slide 0');
          document.querySelector('[data-dot="2"]').click();
          expect(index === 2, 'manual dot switches to slide 2');

          const ticksBeforeResume = ticks;
          const resumed = BiliTidy.normalize();
          resumed.page.carousel = false;
          window.__setSettings(resumed);
          await wait(420);
          expect(ticks > ticksBeforeResume, 'setting page.carousel=false immediately resumes autoplay (ticks ' + ticksBeforeResume + ' -> ' + ticks + ')');

          const pausedAgain = BiliTidy.normalize();
          pausedAgain.page.carousel = true;
          window.__setSettings(pausedAgain);
          const snap = index;
          const ticksWhenPaused = ticks;
          await wait(420);
          expect(index === snap && ticks === ticksWhenPaused, 'setting page.carousel=true stops autoplay again');

          const masterOff = BiliTidy.normalize();
          masterOff.enabled = false;
          window.__setSettings(masterOff);
          await wait(420);
          expect(ticks > ticksWhenPaused, 'disabling master switch resumes autoplay (ticks ' + ticksWhenPaused + ' -> ' + ticks + ')');

          stopTimer();
          document.querySelector('#result').textContent = JSON.stringify({checks, failures});
        })();
      </script>
    </body></html>`);
    const html = execFileSync(browser, [
      '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
      '--disable-extensions', '--disable-background-networking', '--virtual-time-budget=5000',
      `--user-data-dir=${path.join(temporary, 'profile')}`, '--dump-dom',
      require('node:url').pathToFileURL(path.join(temporary, 'index.html')).href
    ], {encoding: 'utf8', timeout: 25000, maxBuffer: 2 * 1024 * 1024, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore']});
    const match = html.match(/<pre id="result">([^<]+)<\/pre>/);
    assert.ok(match, 'Browser must return carousel test result');
    const result = JSON.parse(match[1]);
    assert.ok(result.checks >= 9, 'All carousel assertions must execute');
    assert.deepEqual(result.failures, [], result.failures.join('\n'));
  } finally {
    try { fs.rmSync(temporary, {recursive: true, force: true, maxRetries: 3, retryDelay: 100}); } catch {}
  }
});
