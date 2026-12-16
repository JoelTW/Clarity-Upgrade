// Launch Chrome as a person's browser would look to the app: the app's bot
// guard (src/guard.js) turns away automated browsers, as it should.
const { chromium } = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright');
const UA = 'Mozilla/5.0 (Linux; Android 15; Pixel 10a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
async function launch({ asBot = false } = {}) {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome',
    args: asBot ? [] : ['--disable-blink-features=AutomationControlled'] });
  if (asBot) return browser;
  const newContext = browser.newContext.bind(browser);
  browser.newContext = (opts) => newContext(Object.assign({ userAgent: UA }, opts));
  browser.newPage = async (opts) => (await browser.newContext(opts)).newPage();
  return browser;
}
module.exports = { launch };
