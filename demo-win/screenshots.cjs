// Only called by --check, with an ephemeral database seeded by the demo.
const { chromium } = require('../frontend/node_modules/playwright');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = async function capture(origin) {
  const browser = await chromium.launch({channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge'});
  try {
    const page = await browser.newPage({viewport: {width:1360, height:880}});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const snapshot = async name => {
      await page.evaluate(() => document.fonts.ready);
      // Wait for the charts' entrance animations.
      await page.waitForTimeout(1100);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name);
      await page.screenshot({path: path.join(__dirname,'../.artifacts/screenshots',name+'.png')});
      console.log('Snapshot', name);
    };
    await page.goto(origin);
    await page.locator('#email').waitFor();
    await snapshot('login');
    const heading = page.locator('main h1');
    assert.ok(await heading.evaluate(el=>parseFloat(getComputedStyle(el).lineHeight)>=parseFloat(getComputedStyle(el).fontSize)),'Login heading line height');
    await page.setViewportSize({width:390,height:844});
    await snapshot('login-390');
    await page.setViewportSize({width:1360,height:880});
    await page.locator('#email').fill('admin1@example.test');
    await page.locator('#matKhau').fill('password123');
    await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
    await page.getByRole('heading',{name:'Tổng quan học vụ'}).waitFor();
    for (const name of ['home','de-tai','ai-tutor','analytics-dashboard']) {
      for (const mobile of [false, true]) {
        await page.setViewportSize(mobile ? {width:390,height:844} : {width:1360,height:880});
        await page.goto(origin+'/'+(name==='home' ? '' : name));
        await page.locator('main').waitFor();
        await page.locator('[aria-busy=true]').first().waitFor({state:'hidden'});
        await snapshot(name+(mobile ? '-390' : ''));
        if(name==='home' && mobile) {
          const bell=page.getByRole('button',{name:/Thông báo học vụ/});
          await bell.click();
          const notices=page.getByRole('region',{name:'Hộp thông báo'});
          await notices.getByRole('button',{name:/Chưa đọc \(/}).click();
          assert.ok(await notices.evaluate(el=>el.getBoundingClientRect().left>=0 && el.getBoundingClientRect().right<=innerWidth && el.scrollWidth<=el.clientWidth+1));
          await snapshot('thong-bao-390');
          await page.keyboard.press('Escape');
          assert.ok(await bell.evaluate(el=>document.activeElement===el));
        }
        if(name==='home' && !mobile) {
          await page.getByRole('button',{name:'Thu gọn thanh điều hướng'}).click();
          await page.keyboard.press('Control+k');
          const quick=page.getByRole('combobox',{name:'Tìm phân hệ'});
          await quick.fill('hoc vu');
          await snapshot('tim-nhanh');
          await page.keyboard.press('Escape');
          await page.getByRole('button',{name:'Mở rộng thanh điều hướng'}).click();
        }
        if(name==='de-tai' && mobile) {
          const status=page.getByRole('combobox',{name:/Trạng thái/});
          assert.ok(await status.evaluate(el=>el.clientWidth>=162),'Mobile status selector width');
        }
        if(name==='analytics-dashboard' && mobile) {
          await page.getByText('Bảng số liệu công bố theo năm',{exact:true}).click();
          const chart=page.getByRole('region',{name:'Số liệu công bố'});
          await chart.getByRole('table').waitFor();
          assert.ok(await chart.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
};
