// Use only with run.cjs --check --portal, against a freshly seeded temporary database.
const {chromium}=require('../frontend/node_modules/playwright');
const assert=require('node:assert/strict');
const path=require('node:path');

module.exports=async origin=>{
  const browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||'msedge'});
  const finalReview=process.argv.includes('--final');
  const semesters=process.argv.includes('--semesters');
  const panelReview=semesters || process.argv.includes('--panel');
  const sessions=new Map();
  const folder=path.join(__dirname,'../.artifacts/portal');
  require('node:fs').mkdirSync(folder,{recursive:true});
  const failures=[];
  try {
    for (const [user,routes] of [
      ['admin1',['','de-tai','hoi-dong','hoc-phan','ho-so','nguoi-dung','analytics-dashboard','kiem-tra-dao-van','ai-tutor']],
      ['ncs60',['','ho-so','hoc-phan','ai-tutor']],
      ['gv60',['','de-tai','hoi-dong','hoc-phan']],
    ]){
      const page=await browser.newPage();
      page.setDefaultTimeout(7500);
      page.on('pageerror',err=>failures.push(err.message));
      async function snap(name,mobile) {
        await page.setViewportSize(mobile?{width:390,height:844}:{width:1366,height:900});
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(280);
        await page.evaluate(()=>window.scrollTo(0,0));
        const key=user+'-'+name+(mobile?'-390':'');
        const size=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        if(size>1) failures.push(key+' overflow '+size);
        await page.screenshot({path:path.join(folder,key+'.png'),animations:'disabled'});
        console.log('Screen',key,'overflow',size);
      }
      await page.goto(origin);
      await page.locator('#email').waitFor();
      if(user==='admin1') {
        await snap('login',false); await snap('login',true);
        await page.getByRole('button',{name:'Đăng ký tài khoản dự tuyển'}).click();
        await snap('du-tuyen',true);
        await page.getByRole('button',{name:'Quay lại đăng nhập'}).click();
      }
      await page.locator('#email').fill(user+'@example.test');
      await page.locator('#matKhau').fill('password123');
      await page.getByRole('button',{name:'Đăng nhập',exact:true}).click();
      await page.getByRole('heading',{name:'Tổng quan học vụ'}).waitFor();
      for(const route of routes){
        await page.setViewportSize({width:1366,height:900});
        if(route==='hoi-dong' && user==='admin1'){
          // Hold the first request so the pending state can be checked without a timing race.
          const endpoint='**/api/v1/hoi-dong';
          let release;
          const gate=new Promise(resolve=>{release=resolve;});
          await page.route(endpoint, async request=>{
            await gate;
            await request.fulfill({status:503, json:{}});
          },{times:1});
          await page.goto(origin+'/'+route);
          try{
            await page.getByRole('status').filter({hasText:'Đang tải lịch'}).waitFor();
            assert.equal(await page.getByText(/Chưa có hội đồng trong phạm vi/).count(),0);
            await snap('cho-lich',true);
          }finally{release();}
          const error=page.getByRole('alert').filter({hasText:'Không tải được hội đồng'});
          await error.waitFor();
          assert.equal(await page.getByText(/Chưa có hội đồng trong phạm vi/).count(),0);
          await snap('loi-lich',true);
          await error.getByRole('button',{name:'Thử lại'}).click();
          await page.getByRole('searchbox',{name:'Tìm hội đồng'}).waitFor();
          assert.equal(await error.count(),0);
        }else{
          await page.goto(origin+'/'+route);
        }
        await page.locator('#main-content').waitFor();
        await page.waitForTimeout(route.includes('analytics')||!route?990:390);
        for(const mobile of [false,true]) {
          if(mobile && route==='ai-tutor'){
            await page.setViewportSize({width:390,height:844});
            await page.reload();
            await page.getByRole('textbox',{name:'Nhập câu hỏi'}).waitFor();
          }
          await snap(route||'home',mobile);
        }
        if (semesters && route==='hoc-phan' && user==='ncs60') {
          const terms=page.getByRole('region',{name:'Kết quả theo học kỳ'});
          await terms.getByText(/GPA tăng 1,75 điểm/).waitFor();
          await terms.getByText(/1 môn chờ điểm/).waitFor();
          const picker=page.getByRole('combobox',{name:'Lọc học kỳ'});
          await picker.selectOption({index:2});
          const marks=page.getByRole('region',{name:'Bảng điểm học phần'});
          assert.equal(await marks.locator('tbody tr').count(),2);
          assert.ok(await marks.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
          await page.locator('#ket-qua-mon').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
          await page.evaluate(()=>window.scrollBy(0,-75));
          await page.screenshot({path:path.join(folder,'ncs60-bang-diem-390.png'),animations:'disabled'});
          await page.getByRole('button',{name:'In bảng điểm tích lũy'}).click();
          const transcript=page.locator('#printable-transcript');
          await transcript.getByText('Phương pháp nghiên cứu định lượng',{exact:true}).waitFor();
          await transcript.getByText('Chuyên đề nghiên cứu chuyên sâu',{exact:true}).waitFor();
          await page.getByRole('dialog').getByRole('button',{name:'Đóng',exact:true}).click();
          await picker.selectOption('');
          await terms.getByRole('link',{name:'Hỏi Tutor về điểm'}).click();
          const prompt=page.getByRole('textbox',{name:'Nhập câu hỏi'});
          assert.match(await prompt.inputValue(),/GPA theo học kỳ/);
          await prompt.press('Enter');
          await page.getByText(/GPA tăng 1,75 điểm/).first().waitFor();
          assert.doesNotMatch(await page.locator('body').innerText(),/Đạt 0\/0/);
          await snap('so-sanh',false);
          await snap('so-sanh',true);
          await page.goto(origin+'/hoc-phan?tab=register');
          const list=page.getByRole('region',{name:'Đăng ký học phần mới'});
          const term=list.getByRole('combobox',{name:'Học kỳ đăng ký'});
          const find=list.getByRole('searchbox',{name:'Tìm học phần đăng ký'});
          await list.getByText(/Sĩ số được kiểm tra lại/).waitFor();
          await find.fill('phan tich chuoi thoi gian');
          await list.getByText('Chưa mở lớp kỳ này').waitFor();
          const next=await term.locator('option').last().getAttribute('value');
          await term.selectOption(next);
          await find.fill('khong co mon thu nghiem');
          await list.getByRole('button',{name:'Xóa bộ lọc'}).click();
          await find.fill('phan tich chuoi thoi gian');
          await list.getByText('Còn 18/18 chỗ').waitFor();
          await snap('dang-ky',false);
          await snap('dang-ky',true);
          const open=list.getByRole('button',{name:'Đăng ký Phân tích chuỗi thời gian'});
          await open.focus();
          await open.press('Enter');
          const modal=page.getByRole('dialog',{name:'Xác nhận đăng ký'});
          await modal.waitFor();
          await snap('xac-nhan-mon',true);
          await page.keyboard.press('Escape');
          await modal.waitFor({state:'hidden'});
          assert.ok(await open.evaluate(el=>el===document.activeElement));
          await open.click();
          await modal.getByRole('button',{name:'Xác nhận đăng ký'}).click();
          await list.getByText('Đã đăng ký kỳ này').waitFor();
          await list.getByText('Đã chọn 3/12 tín chỉ').waitFor();
          await list.getByText('Còn 17/18 chỗ').waitFor();
          const routePattern='**/mon-hoc/lop-hoc-phan';
          await page.route(routePattern,r=>r.fulfill({status:503,body:'{}'}));
          await list.getByRole('button',{name:'Cập nhật sĩ số'}).click();
          await list.getByRole('alert').waitFor();
          await page.unroute(routePattern);
          await list.getByRole('button',{name:'Cập nhật sĩ số'}).click();
          await list.getByText('Còn 17/18 chỗ').waitFor();
          console.log('Semester GPA, Tutor, registration, seat count, error recovery and focus passed');
        }
        if(route==='hoc-phan' && user==='admin1'){
          const box=page.getByRole('searchbox',{name:'Tìm môn học'});
          await box.fill('fixture-no-course');
          await page.getByRole('button',{name:'Xóa tìm kiếm'}).click();
          await box.fill('chuyen de');
          assert.ok(await page.locator('.course-list tbody tr').count());
          assert.ok(await page.locator('.course-list').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        }
        if(route==='hoi-dong' && user==='admin1'){
          const search=page.getByRole('searchbox',{name:'Tìm hội đồng'});
          await search.fill('fixture-empty');
          await page.getByText(/Không có hội đồng phù hợp/).waitFor();
          await snap('loc-trong',true);
          await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
          assert.equal(await search.inputValue(),'');
          await page.getByText('Lập hội đồng',{exact:true}).first().click();
          await snap('lap-hoi-dong',true);
        }
        if(route==='nguoi-dung'){
          await page.getByRole('searchbox',{name:'Tìm kiếm người dùng'}).fill('nghien cuu sinh thuc hanh');
          await page.locator('.account-list').getByText('Nghiên cứu sinh thực hành',{exact:true}).waitFor();
          await page.getByRole('button',{name:'Xóa bộ lọc'}).click();
          for (const [title,screen] of [['Xem chi tiết hồ sơ','tai-khoan'],['Chỉnh sửa thông tin hành chính','sua-tai-khoan'],['Đặt lại mật khẩu','dat-lai-mat-khau']]){
            const button=page.getByTitle(title,{exact:true}).first();
            await button.click();
            const modal=page.getByRole('dialog');
            await modal.waitFor();
            assert.ok(await modal.evaluate(el=>el.contains(document.activeElement)));
            await snap(screen,true);
            await page.keyboard.press('Escape');
            await modal.waitFor({state:'hidden'});
            assert.ok(await button.evaluate(el=>document.activeElement===el));
          }
        }
        if(route==='nguoi-dung' && finalReview) {
          const search=page.getByRole('searchbox',{name:'Tìm kiếm người dùng'});
          await search.fill('gv60@example.test');
          const account=page.locator('.account-list tbody tr').filter({hasText:'gv60@example.test'});
          const lock=account.getByTitle('Khóa tài khoản',{exact:true});
          await lock.click();
          const dialog=page.getByRole('dialog');
          await snap('khoa-tai-khoan',true);
          await page.keyboard.press('Escape');
          assert.ok(await lock.evaluate(el=>el===document.activeElement));
          await lock.click();
          await dialog.getByRole('button',{name:'Xác nhận khóa',exact:true}).click();
          await account.getByText('Đã khóa',{exact:true}).waitFor();
          await account.getByTitle('Mở khóa tài khoản',{exact:true}).click();
          await dialog.getByRole('button',{name:'Xác nhận mở khóa'}).click();
          await account.getByText('Đang hoạt động',{exact:true}).waitFor();
          await account.getByTitle('Chỉnh sửa thông tin hành chính').click();
          assert.equal(await dialog.getByText('Vai trò hệ thống').count(),0);
          await dialog.getByLabel('Email *',{exact:true}).fill('admin1@example.test');
          await dialog.getByRole('button',{name:'Lưu thay đổi'}).click();
          const message=dialog.getByRole('alert');
          await message.waitFor();
          await page.waitForFunction(()=>document.activeElement?.getAttribute('role')==='alert');
          assert.equal(await dialog.getByLabel('Email *',{exact:true}).inputValue(),'admin1@example.test');
          await snap('trung-email',true);
          await page.keyboard.press('Escape');
          await page.getByRole('button',{name:'Thông báo',exact:true}).last().click();
          const group=dialog.getByRole('combobox');
          assert.equal(await group.inputValue(),'');
          await group.selectOption('GiangVien');
          await snap('thong-bao',true);
          await page.keyboard.press('Escape');
          const download=page.waitForEvent('download');
          await page.getByRole('button',{name:'Xuất CSV'}).click();
          const csv=require('node:fs').readFileSync(await (await download).path(),'utf8');
          assert.ok(csv.includes('gv60@example.test') && !csv.includes('admin1@example.test'));
          console.log('Access, profile validation, broadcast preview and filtered CSV passed.');
        }
        if (panelReview && route==='analytics-dashboard') {
          const XLSX=require('../frontend/node_modules/xlsx');
          const detail=page.getByRole('checkbox',{name:'Kèm danh sách có tên và mã học viên'});
          for (const includeNames of [false,true]) {
            assert.equal(await detail.isChecked(),false);
            if (includeNames) await detail.check();
            const download=page.waitForEvent('download');
            await page.locator('#btn-export-excel').click();
            const file=await download;
            const book=XLSX.read(require('node:fs').readFileSync(await file.path()));
            const rows=book.SheetNames.map(name=>XLSX.utils.sheet_to_json(book.Sheets[name],{header:1}));
            const text=JSON.stringify(rows);
            assert.equal(text.includes('DEMO60'),includeNames);
            assert.equal(book.SheetNames.includes('Cảnh báo học vụ'),includeNames);
            assert.ok(book.SheetNames.includes('Năng suất công bố') && book.SheetNames.includes('Phân nhóm'));
            assert.equal(await detail.isChecked(),false);
            if(!includeNames) await file.saveAs(path.join(folder,'Bao-cao-tong-hop-mau.xlsx'));
          }
          console.log('Checked both Excel scopes and privacy reset');
        }
        if (panelReview && user==='ncs60' && route==='ai-tutor') {
          const input=page.getByRole('textbox',{name:'Nhập câu hỏi'});
          await input.fill('Theo TT 18, nghiên cứu sinh báo cáo tiến độ mấy tháng một lần?');
          await input.press('Enter');
          await page.getByText(/mỗi 6 tháng/).first().waitFor();
          for(const mobile of [false,true]) await snap('tutor-tra-loi',mobile);
          await input.fill('Test nội bộ · demo+example@example.test · 090 123 4567');
          await input.press('Enter');
          await page.getByText(/ĐÃ ẨN EMAIL/).first().waitFor();
          assert.doesNotMatch(await page.locator('body').innerText(),/example\.test|090 123/);
          console.log('Tutor reply, keyboard and protected text verified');
        }
        if(route==='kiem-tra-dao-van'){
          const crossref=page.getByRole('checkbox',{name:/Crossref/});
          assert.equal(await crossref.isChecked(),false);
          await page.getByRole('textbox',{name:'Nội dung cần đối chiếu'}).fill('Đây là dữ liệu mô phỏng để đối chiếu tiêu đề của một công trình nghiên cứu.');
          const check=page.getByRole('button',{name:'Đối chiếu văn bản'});
          assert.ok(await check.isEnabled());
          await crossref.check();
          assert.ok(await check.isDisabled());
          await crossref.uncheck();
        }
        if(!route && user==='ncs60'){
          await page.getByRole('link',{name:'Báo cáo tiến độ',exact:true}).click();
          await page.locator('#bao-cao').waitFor();
          await page.waitForFunction(()=>document.querySelector('#bao-cao').getBoundingClientRect().top<innerHeight);
          assert.equal(await page.locator('main a[href="/kiem-tra-dao-van"]').count(),0);
          if(panelReview){
            const form=page.locator('#cong-bo form').first();
            assert.equal(await form.locator('#publication-role').inputValue(),'');
            const paper=page.locator('#cong-bo article').filter({hasText:'chưa xác minh 1'}).first();
            await paper.getByText('Bổ sung vai trò tác giả').click();
            await paper.getByRole('combobox').selectOption('Đồng tác giả (Co-Author)');
            await paper.getByRole('button',{name:'Lưu bổ sung'}).click();
            await paper.locator('p').filter({hasText:'Đồng tác giả'}).waitFor();
            console.log('Publication metadata completed without a default role');
          }
        }
        if(!route && user==='gv60'){
          await page.getByRole('link',{name:'Nhập điểm',exact:true}).click();
          await page.locator('button[aria-pressed=true]').filter({hasText:'Nhập điểm học phần'}).waitFor();
        }
        if(route==='' && user==='admin1'){
          for (const width of [768,1024,1152,1221,1280,1440]){
            await page.setViewportSize({width,height:900});
            await page.waitForTimeout(100);
            if(!await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)) failures.push('nav '+width);
          }
          await page.locator('[aria-labelledby="next-deadlines"] a[href^="/de-tai/"]').first().click();
          await page.locator('#defense-checklist').waitFor();
          for(const mobile of [false,true]) await snap('ho-so-de-tai',mobile);
        }
      }
      if (panelReview) sessions.set(user,page);
      else await page.close();
    }
    if (panelReview) {
      const reason='Xin bảo lưu để hoàn thành đợt thực tập nghiên cứu.';
      const note='Đã rà soát kế hoạch thực tập với học viên.';
      const rejection='Cần bổ sung xác nhận của đơn vị tiếp nhận.';
      async function openRequests(user) {
        const page=sessions.get(user);
        await page.setViewportSize({width:390,height:844});
        await page.goto(origin+'/ho-so#don');
        const panel=page.getByRole('region',{name:'Đơn học vụ'});
        await panel.waitFor();
        return panel;
      }
      const panel=await openRequests('ncs60');
      const trigger=panel.getByText('Nộp đơn mới',{exact:true});
      await trigger.focus();
      await trigger.press('Enter');
      await panel.getByLabel('Số tháng đề nghị').fill('2');
      await panel.getByLabel('Lý do và kế hoạch').fill(reason);
      await panel.locator('input[type=file]').setInputFiles({name:'thuc-tap.txt',mimeType:'text/plain',buffer:Buffer.from('test')});
      await panel.getByText(/Vui lòng chọn tệp thuộc/).waitFor();
      await panel.getByRole('button',{name:'Gửi đơn',exact:true}).click();
      await panel.getByText('Chờ người hướng dẫn',{exact:true}).first().waitFor();
      for (const user of ['gv60','admin1']) {
        const list=await openRequests(user);
        const row=list.getByRole('listitem').filter({hasText:reason});
        await row.getByText('Xử lý đơn',{exact:true}).click();
        await row.getByRole('textbox').first().fill(user==='gv60' ? note : rejection);
        await row.getByRole('button',{name:user==='gv60'?'Chuyển Phòng đào tạo':'Từ chối',exact:true}).click();
        await row.getByText(user==='gv60'?'Chờ Phòng đào tạo':rejection,{exact:true}).waitFor();
      }
      const result=panel;
      await result.getByRole('button',{name:'Cập nhật trạng thái'}).click();
      await trigger.click();
      await result.getByText(note,{exact:true}).waitFor();
      await result.getByText(rejection,{exact:true}).waitFor();
      await result.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const student=sessions.get('ncs60');
      assert.ok(await student.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await student.screenshot({path:path.join(folder,'don-hoc-vu-390.png'),animations:'disabled'});
      console.log('Request verified across three roles at 390px');
    }
    console.log('Portal findings',JSON.stringify(failures));
    assert.deepEqual(failures,[]);
  } finally { await browser.close(); }
};
