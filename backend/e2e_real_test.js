const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFileSync, mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { Client } = require('pg');

require('dotenv').config({ path: path.join(__dirname, '.env') });
// Alphabetic fixture names stay distinct without ever looking like a personal ID to the Tutor.
const runId = randomUUID().replaceAll('-', '').slice(0, 12).replace(/[0-9]/g, n => 'ghijklmnop'[Number(n)]);
const database = 'qldt_e2e_' + runId;
const password = 'E2E-' + randomUUID();
const samplePdf = readFileSync(path.join(__dirname, 'test/fixtures/admission-sample.pdf'));
let apiBase;
const { dateInVietnam, addCalendarMonths } = require('./dist/common/academic-dates');
const today = dateInVietnam();
const priorNotice = today < '2026-01-01' ? today : '2026-01-01';

let count = 0;
async function call(label, status, route, { auth, method = 'GET', body } = {}) {
  const headers = {};
  if (auth) headers.Authorization = 'Bearer ' + auth;
  if (body && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const resp = await fetch(apiBase + route, {
    method,
    headers,
    body: body instanceof FormData ? body : body && JSON.stringify(body),
  });
  if (resp.ok && method === 'GET') {
    assert.equal(resp.headers.get('x-content-type-options'),'nosniff');
    assert.match(resp.headers.get('cache-control') || '',/no-store/);
  }
  const type = resp.headers.get('content-type');
  const data = type?.includes('application/json') ? JSON.parse(await resp.text()) : null;
  if (![status].flat().includes(resp.status))
    throw Error(
      label + ' expected ' + status + ' received ' + resp.status + ' ' + JSON.stringify(data?.message),
    );
  console.log(++count, label, resp.status);
  return data;
}
const post = (l, p, a, b, s = 201) => call(l, s, p, { auth: a, method: 'POST', body: b });
const patch = (l, p, a, b, s = 200) => call(l, s, p, { auth: a, method: 'PATCH', body: b });
const get = (l, p, a, s = 200) => call(l, s, p, { auth: a });
const upload = (label, auth) => {
  const f = new FormData();
  f.append('file', new Blob([samplePdf], { type: 'application/pdf' }), 'test-document.pdf');
  return post(label, '/upload/single', auth, f);
};
const login = (email) =>
  post('Login ' + email.split('@')[0], '/auth/login', null, { email, matKhau: 'password123' }, 200);
async function testWorkflows(dataSource) {
  const adm = await login('admin1@example.test');
  const lec = await login('gv1@example.test');
  const auth = adm.accessToken;
  await require('../demo-win/reviewer.cjs').seedReviewer(dataSource);
  const reviewer = (await login('doichieu@example.test')).accessToken;
  const approve = id => ({id,ketQua:'XacNhan',nhanXet:'Đã kiểm tra bản quyết định và hồ sơ gốc.'});
  const g = lec.accessToken;
  await post('Create major after seed (auto-generated identifier)', '/chuyen-nganh', auth, {
    tenCn: 'Fixture major ' + runId,
    trinhDoDaoTao: 'ThacSi',
    soTinChiCt: 60,
  });
  await post('Create course after seed (auto-generated identifier)', '/mon-hoc', auth, {
    tenMh: 'Fixture course ' + runId,
    soTinChi: 3,
    maCn: 3,
    loaiHp: 'TuChon',
  });
  const advisors = await get('Weighted advisor availability', '/users/giang-vien', auth);
  const accountRows = await get('Administrative advisor workloads', '/users', auth);
  assert.ok(advisors.some(advisor => !Number.isInteger(advisor.soNcsDangHd)));
  for (const advisor of advisors) {
    const listed = accountRows.find(row => row.maNd === advisor.maGv);
    assert.equal(listed.ncsDangHuongDan, advisor.soNcsDangHd);
    assert.equal(advisor.conTrong, Math.max(0, advisor.hanMucToiDa - advisor.soNcsDangHd));
  }
  const majorRows = await get('Existing majors', '/chuyen-nganh', auth);
  const courses = await get('Courses', '/mon-hoc', auth);
  const shared = await post('Create compulsory course for all majors', '/mon-hoc', auth, {
    tenMh: 'Shared required course ' + runId, soTinChi: 3, loaiHp: 'BatBuoc',
  });
  const sharedTerm = { maMh: shared.maMh, hocKyNamHoc: 'HK2_2026-2027' };
  await post('Assign shared course', '/mon-hoc/phan-cong', auth, { ...sharedTerm, maGv: lec.user.maNd });
  const teacherUrl = '/users/' + lec.user.maNd;
  const statusUrl = teacherUrl + '/trang-thai';
  await patch('Only an administrator manages access', statusUrl, g, {trangThai:'Locked'}, 403);
  await patch('Self lock is prohibited', '/users/' + adm.user.maNd + '/trang-thai', auth, {trangThai:'Locked'}, 400);
  await patch('Require explicit access state', statusUrl, auth, {}, 400);
  await patch('Graduation cannot be set as an access state', statusUrl, auth, {trangThai:'Graduated'}, 400);
  await patch('Role immutable in profile editor', teacherUrl, auth, {vaiTro:'Admin'}, 400);
  await patch('Access immutable in profile editor', teacherUrl, auth, {trangThai:'Locked'}, 400);
  const spare = await post('Create lecturer for access workflow', '/users', auth, {
    vaiTro:'GiangVien', hoTen:'Giảng viên kiểm thử', email:runId+'-access@example.test', hocVi:'Tiến sĩ',
  });
  const spareUrl = '/users/'+spare.maNd+'/trang-thai';
  const lockResult = await Promise.all([1,2].map(i => patch('Concurrent explicit lock '+i,spareUrl,auth,{trangThai:'Locked'})));
  assert.ok(lockResult.every(row => row.trangThai==='Locked'));
  assert.equal((await get('Exclude locked lecturers from selection','/users/giang-vien',auth)).some(t=>t.maGv===spare.maNd),false);
  const recipients = await get('Read active faculty for broadcast','/users/giang-vien',auth);
  const receipt = await post('Send in-app message to active faculty','/users/broadcast',auth,{
    doiTuong:'GiangVien', tieuDe:'Lịch học mẫu', noiDung:'Thông báo kiểm thử'
  });
  assert.equal(receipt.soNguoiNhan,recipients.length);
  assert.equal(receipt.thatBai,0);
  await post('Reject assignment to inactive lecturer','/mon-hoc/phan-cong',auth,{...sharedTerm,maGv:spare.maNd},400);
  await patch('Restore access explicitly',spareUrl,auth,{trangThai:'Active'});
  const duplicate = {...sharedTerm,maGv:spare.maNd};
  const alias = {...duplicate,hocKyNamHoc:'HK2 (2026-2027)'};
  await post('Assign canonical semester','/mon-hoc/phan-cong',auth,duplicate);
  await post('Assign legacy semester','/mon-hoc/phan-cong',auth,alias);
  assert.equal((await get('Only one assignment for semester aliases','/mon-hoc/phan-cong',auth)).filter(t=>t.maGv===spare.maNd).length,1);
  await call('Withdraw by legacy semester',200,'/mon-hoc/phan-cong',{auth,method:'DELETE',body:alias});
  assert.equal((await get('Withdrawal applies to both spellings','/mon-hoc/phan-cong',auth)).some(t=>t.maGv===spare.maNd),false);
  const adminPdf = (await upload('Admin uploads a sample PDF', auth)).url;
  async function enroll(level, majorId, id) {
    const email = id + '-' + runId + '@example.test';
    const hoTen = 'Hoc vien ' + id.toUpperCase();
    const applicant = await post(id + ' register', '/auth/register', null, {
      email,
      hoTen,
      matKhau: password,
    });
    const token = applicant.accessToken;
    const attach = (await upload(id + ' upload diploma', token)).url;
    const major = majorRows.find((m) => m.maCn === majorId);
    const don = await post(id + ' apply', '/ho-so/don-tuyen-sinh', token, {
      email,
      hoTen,
      trinhDoDangKy: level,
      chuyenNganhDangKy: major.tenCn,
      bangTotNghiepUrl: attach,
    });
    const url = '/ho-so/don-tuyen-sinh/' + don.maDon;
    await patch(id + ' admission approved', url + '/duyet', auth, {
      fileQuyetDinhUrl: adminPdf,
      ghiChuAdmin: 'Verified fixture',
    });
    assert.equal((await get(id + ' decision hash check', url + '/verify-signature', token)).isValid, true);
    const enrollment = {
      mshv: (id + runId).toUpperCase(),
      maChuyenNganh: majorId,
      khoaHoc: 'K2026',
      ...(level==='ThacSi' && {thangChuanThacSi:24}),
      ngayNhapHoc: level === 'ThacSi' ? addCalendarMonths(today,-9) : today,
      ngayThongBaoTuyenSinh: level === 'ThacSi' ? addCalendarMonths(today,-10) : priorNotice,
    };
    if (level === 'ThacSi') {
      await patch('Notice after enrollment rejected', url + '/nhap-hoc', auth, {
        ...enrollment, ngayThongBaoTuyenSinh: addCalendarMonths(today, 1),
      }, 400);
    }
    const entered = await patch(id + ' enrollment', url + '/nhap-hoc', auth, enrollment);
    assert.equal(entered.trangThai, 'DaNhapHoc');
    const self = await get(id + ' student profile', '/ho-so/hoc-vien/toi', token);
    assert.equal(self.ngayThongBaoTuyenSinh, enrollment.ngayThongBaoTuyenSinh);
    assert.equal(self.mshv, (id + runId).toUpperCase());
    return { ...applicant, attach };
  }
  const mastersStudent = await enroll('ThacSi', 3, 'msc');
  const s = mastersStudent.accessToken;
  const term = 'HK3_2026-2027';
  const legacy = 'HK3 (2026-2027)';
  const createElective = (name, soTinChi) => post('Create elective ' + name, '/mon-hoc', auth, {
    tenMh: name + ' ' + runId, soTinChi, loaiHp: 'TuChon',
  });
  const closedCourse = await createElective('Registration window', 1);
  const windowDto = { maMh: closedCourse.maMh, hocKyNamHoc: term, tuNgay: addCalendarMonths(today,-2), denNgay: addCalendarMonths(today,-1), siSo:1 };
  await post('Configure registration window', '/mon-hoc/lop-hoc-phan', auth, windowDto);
  await post('Reject closed section alias', '/mon-hoc/dang-ky', s, {maMh:closedCourse.maMh,hocKyNamHoc:legacy},400);
  await post('Reopen section', '/mon-hoc/lop-hoc-phan', auth, {...windowDto,denNgay:today});
  const offerings = await get('Read course registration calendar','/mon-hoc/lop-hoc-phan', s);
  assert.ok(offerings.some(row=>row.maMh===closedCourse.maMh && row.siSo===1));
  const base = await createElective('Baseline', 9);
  const options = [await createElective('Elective A', 3), await createElective('Elective B', 3)];
  const register = (course, semester, status) => post('Semester registration', '/mon-hoc/dang-ky', s,
    { maMh: course.maMh, hocKyNamHoc: semester }, status);
  await register(base,'HK1_2026-2028',400);
  for (const option of options) {
    await register(option, legacy);
    await call('Cancel elective', 200, '/mon-hoc/dang-ky/' + option.maMh + '/' + encodeURIComponent(term),
      { method: 'DELETE', auth: s });
  }
  const duplicates = await Promise.all([register(base, term, [201, 409]), register(base, legacy, [201, 409])]);
  assert.equal(duplicates.filter((result) => result.maMh === base.maMh).length, 1);
  const race = await Promise.all([register(options[0], term, [201, 400]), register(options[1], legacy, [201, 400])]);
  assert.equal(race.filter((result) => result.trangThai === 'DaDangKy').length, 1);
  assert.match(race.find((result) => result.statusCode === 400).message, /15\/12/);
  await register(base,'HK1_2027-2028',409);
  const gradeUrl = '/mon-hoc/gpa/' + mastersStudent.user.maNd;
  await post('Assign elective in canonical term', '/mon-hoc/phan-cong', auth, {
    maMh: base.maMh, maGv: lec.user.maNd, hocKyNamHoc: term,
  });
  await patch('Record failing grade', '/mon-hoc/diem', g, {
    maHv: mastersStudent.user.maNd, maMh: base.maMh, hocKyNamHoc: legacy, diem: 4.5,
  });
  const transcript = await get('Transcript after concurrent re-enrollment', '/mon-hoc/dang-ky/' + mastersStudent.user.maNd, s);
  assert.equal(transcript.length, 3);
  assert.equal(transcript.filter((row) => row.trangThai !== 'Huy').reduce((n, row) => n + row.monHoc.soTinChi, 0), 12);
  assert.equal(transcript.find((row) => row.trangThai === 'Huy').ketQua, null);
  assert.deepEqual(transcript.find((row) => row.maMh === base.maMh).ketQua, { diemChu: 'D+', diem4: 1.5, dat: false });
  const gpa = await get('GPA for a learner whose only grade is 4.5', gradeUrl, s);
  assert.deepEqual([gpa.gpa10, gpa.gpa4, gpa.tongMonCoDiem, gpa.tongMonHoanThanh, gpa.tongTinChiTichLuy], [4.5, 1.5, 1, 0, 0]);
  assert.equal(gpa.chiTiet[0].diemChu, 'D+');
  const elected = transcript.find(row => row.maMh !== base.maMh && row.trangThai !== 'Huy');
  async function checkTerm(expected) {
    const {terms} = await get('Compare semester outcomes with grades','/analytics/ket-qua-theo-khoa',auth);
    const row = terms.find(r=>r.ky===term && r.khoa==='K2026' && r.bac==='ThacSi');
    assert.deepEqual([row?.gpa, row?.mau, row?.chuaDat], [expected, 1, 1]);
  }
  await checkTerm(4.5);
  await post('Assign elective','/mon-hoc/phan-cong',auth,{maMh:elected.maMh,maGv:lec.user.maNd,hocKyNamHoc:term});
  await patch('Pass elective','/mon-hoc/diem',g,{maHv:mastersStudent.user.maNd,maMh:elected.maMh,hocKyNamHoc:term,diem:9});
  await checkTerm(5.63);
  await post('Close old test course','/mon-hoc/lop-hoc-phan',auth,windowDto);
  const retryTerm = 'HK1_2027-2028';
  await post('Open same course next year', '/mon-hoc/lop-hoc-phan', auth, {...windowDto,maMh:base.maMh,hocKyNamHoc:retryTerm,tuNgay:addCalendarMonths(today,-1),denNgay:addCalendarMonths(today,1),siSo:10});
  const chosen = courses.filter((x) => x.maCn === 3 && x.loaiHp === 'BatBuoc');
  await patch('Set programme target','/chuyen-nganh/3/hoc-phan',auth,{soTinChiHocPhan:chosen.reduce((s,x)=>s+x.soTinChi,0)});
  const reply = await post('Tutor study path','/ai-tutor/chat',s,{cauHoi:"Em nên đăng ký môn nào? "});
  assert.ok(reply.reply.includes(base.tenMh),reply.reply);
  assert.equal((await register(base,retryTerm)).trangThai,'DaDangKy');
  await post('Restore registration window', '/mon-hoc/lop-hoc-phan', auth, {...windowDto,denNgay:today});
  const councilQuestion = 'Hội đồng của em cần bao nhiêu thành viên?';
  const ask = (label, token, cauHoi, maHt) => post(label, '/ai-tutor/chat', token, { cauHoi, maHt });
  const termGpa=await get('Separate pending retake from previous semester',gradeUrl,s);
  assert.equal(termGpa.hocKy[0].hocKy,retryTerm);
  assert.equal(termGpa.hocKy[0].gpa10,null);
  assert.equal(termGpa.hocKy[1].gpa10,5.63);
  assert.equal(termGpa.hocKy[1].daCham,12);
  assert.equal(termGpa.hocKy[1].khongDat,1);
  assert.equal(termGpa.soSanh,null);
  const myTerms=await ask('Tutor explains incomplete semester GPA',s,'So sánh GPA theo học kỳ của em');
  assert.match(myTerms.reply,/5,63/);
  assert.match(myTerms.reply,/1 môn chờ điểm/);
  assert.equal(myTerms.citations.length,0);
  const simulation = await ask('Simulate GPA using unrounded grade points',s,'Muốn đạt GPA 7,0/10 với 6 tín chỉ mới, em cần bao nhiêu điểm?');
  assert.match(simulation.reply,/9,75\/10/);
  assert.equal(simulation.citations.length,0);
  assert.match((await ask('Recalculate with fewer credits',s,'Còn 3 TC thì sao?',simulation.maHt)).reply,/Chưa thể đạt/);
  assert.match((await ask('Recalculate after two credit changes',s,'Còn 9 TC thì sao?',simulation.maHt)).reply,/8,84\/10/);
  assert.match((await ask('Separate retakes from new credits',s,'Muốn đạt GPA 7 với 3 tín chỉ học lại')).reply,/quy tắc thay điểm/);
  const unclear = await ask('Ask for institutional choice for transitional cohort', s, councilQuestion);
  assert.match(unclear.reply, /2021 hay quy chế 2026/);
  assert.equal(unclear.citations.length, 0);
  const clarified = await ask('Resolve policy clarification in context', s, 'Quy chế 2026', unclear.maHt);
  assert.deepEqual(clarified.citations.map((item) => item.dieuKhoan), ['Điều 11']);
  assert.ok(chosen.length > 0);
  await patch('Configure course credits', '/chuyen-nganh/3/hoc-phan', auth, {
    soTinChiHocPhan: chosen.reduce((s, x) => s + x.soTinChi, 0),
  });
  for (const course of chosen) {
    const enroll = { maMh: course.maMh, hocKyNamHoc: 'HK1_2026-2027' };
    await post('Enroll in required course', '/mon-hoc/dang-ky', s, enroll);
    await post('Assign teaching role', '/mon-hoc/phan-cong', auth, { ...enroll, maGv: lec.user.maNd });
    const grade = await patch('Assigned lecturer enters passing grade', '/mon-hoc/diem', g, {
      ...enroll,
      maHv: mastersStudent.user.maNd,
      diem: 8.5,
    });
    assert.equal(grade.trangThai, 'DaHoanThanh');
  }
  const newTopic = async (actor) =>
    post('Create thesis topic', '/de-tai', actor.accessToken, {
      tenDt: 'De tai thu nghiem ' + runId + actor.user.maNd.slice(0, 5),
      maGvhd: lec.user.maNd,
      fileDeCuong: actor.attach,
    });
  const topic = await newTopic(mastersStudent);
  const topicUrl = '/de-tai/' + topic.maDt;
  await post('Unapproved topic cannot receive student requests', '/don-hoc-vu', s, {
    maDt:topic.maDt, loaiDon:'BaoLuu', soThang:1, lyDo:'Đơn kiểm thử khi chưa duyệt đề tài',
  },400);
  await get('Proposal pending, transcript stays private',gradeUrl,g,403);
  await patch('Supervisor approves thesis', topicUrl + '/trang-thai', g, { trangThai: 'DaDuyet' });
  await get('Approved supervisor can read transcript',gradeUrl,g);
  let verifiedPaper;
  const evidence = async (url, loai, fileUrl, token) => {
    await post('Submit ' + loai, url + '/minh-chung-bao-ve', token, { loai, fileUrl });
    if (loai === 'BanThao') {
      await post('Replacing evidence requires a reason', url + '/minh-chung-bao-ve', token, { loai, fileUrl }, 400);
      await post('Record evidence revision', url + '/minh-chung-bao-ve', token, { loai, fileUrl, lyDoThay: 'Bổ sung trang xác nhận' });
    }
    if (loai === 'CongBo') await patch('Unsubstantiated publication rejected', url + '/minh-chung-bao-ve', auth,
      { loai, trangThai: 'DaDuyet', ghiChu: 'Fixture' }, 400);
    await patch('Review ' + loai, url + '/minh-chung-bao-ve', auth, {
      loai,
      trangThai: 'DaDuyet',
      ghiChu: 'Verified fixture document',
      ...(loai === 'CongBo' && { maBb: verifiedPaper.maBb, vaiTroXacMinh: 'Tác giả chính' }),
    });
  };
  await evidence(topicUrl, 'BanThao', mastersStudent.attach, s);
  await evidence(topicUrl, 'NgoaiNgu', mastersStudent.attach, s);
  await evidence(topicUrl, 'LiemChinh', adminPdf, auth);
  const pending = await get('Coursework still missing despite sufficient credits', topicUrl + '/dieu-kien-bao-ve', g);
  assert.equal(pending.duDieuKien, false);
  const coursework = pending.tieuChi.find((item) => item.id === 'HocPhan');
  assert.equal(coursework.dat, false);
  assert.ok(coursework.chiTiet.includes(shared.tenMh));
  const eligibility = await get('Graduation uses the same course requirements',
    '/mon-hoc/dieu-kien-tot-nghiep/' + mastersStudent.user.maNd, s);
  assert.equal(eligibility.dieuKienList[0].chi_tiet, coursework.chiTiet);
  await patch('Block readiness until required common course passed', topicUrl + '/xac-nhan-du-dieu-kien', g, {}, 400);
  await post('Enroll in shared course', '/mon-hoc/dang-ky', s, sharedTerm);
  const sharedGrade = { ...sharedTerm, maHv: mastersStudent.user.maNd, diem: 8, lyDoSua: 'Điều chỉnh theo phúc khảo' };
  await patch('Pass shared course', '/mon-hoc/diem', g, sharedGrade);
  const planUrl = topicUrl + '/giao-de-tai';
  const assignment = { quyCheDaoTao:'ChuyenTiep2021', dinhHuong:'NghienCuu', ngayGiaoDeTai:today, thangLuanVan:6, canCuGiao:'Quyết định giao đề tài thử nghiệm' };
  await patch('Missing master plan blocks readiness',topicUrl+'/xac-nhan-du-dieu-kien',g,{},400);
  await patch('No short research period',planUrl,auth,{...assignment,thangLuanVan:5},400);
  const applied = {...assignment, dinhHuong:'UngDung',tinChiDeAn:6,thangLuanVan:3};
  await patch('Reject one-month applied project',planUrl,auth,{...applied,thangLuanVan:1},400);
  await patch('Reject five-credit applied project',planUrl,auth,{...applied,tinChiDeAn:5},400);
  await patch('Record newly assigned research',planUrl,auth,assignment);
  await patch('Same day defense blocked',topicUrl+'/xac-nhan-du-dieu-kien',g,{},400);
  await patch('Record effective decision date',planUrl,auth,{...assignment,ngayGiaoDeTai:addCalendarMonths(today,-7)});
  const ready = await get('Load thesis checklist', topicUrl + '/dieu-kien-bao-ve', g);
  assert.equal(ready.duDieuKien,true,JSON.stringify(ready.tieuChi.filter(x=>!x.dat).map(x=>x.chiTiet)));
  const decision = await patch('Confirm defense readiness', topicUrl + '/xac-nhan-du-dieu-kien', g, {});
  assert.equal(decision.deTai.trangThai, 'DuDKBaoVe');
  const other = await login('gv2@example.test');
  const sec = await login('gv3@example.test');
  const revOne = await login('gv4@example.test');
  const revTwo = await login('gv5@example.test');
  const member = await login('gv6@example.test');
  const members = [
    { x: other, c: 'ChuTich' },
    { x: sec, c: 'ThuKy' },
    { x: revOne, c: 'PhanBien1' },
    { x: revTwo, c: 'PhanBien2', coQuanCt: 'Co so ngoai' },
    { x: member, c: 'UyVien' },
  ];
  const testDate = new Date(Date.now() + 2500).toISOString();
  const meeting = await post('Schedule masters defense', '/hoi-dong', auth, {
    maDt: topic.maDt,
    capDanhGia: 'CapTruong',
    ngayBaoVe: testDate,
    diaDiem: 'Phong fixture',
    quyChe: 'ChuyenTiep2021',
    daKiemTraTieuChuan: true,
    thanhVien: members.map(({ x, c, coQuanCt }) => ({ maGv: x.user.maNd, chucDanh: c, coQuanCt })),
  });
  const meetingUrl = '/hoi-dong/' + meeting.maHd;
  const grades = { diemTieuChi1: 2, diemTieuChi2: 2.5, diemTieuChi3: 2.5, diemTieuChi4: 2 };
  await post('Voting blocked before session', meetingUrl + '/cham-diem', other.accessToken, grades, 400);
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, Date.parse(testDate) - Date.now() + 100)));
  for (const { x } of members)
    await post('Council member enters score', meetingUrl + '/cham-diem', x.accessToken, grades);
  const outcome = await patch('Council concludes with minutes', meetingUrl + '/ket-qua', auth, {
    thanhVienCoMat: members.map(({ x }) => x.user.maNd),
    bienBanUrl: adminPdf,
  });
  assert.equal(outcome.ketQua, 'Thông qua');
  await post('Block a second topic while waiting for graduation', '/de-tai', s,
    {tenDt:'Nghiên cứu mô phỏng thứ hai',maGvhd:lec.user.maNd,fileDeCuong:mastersStudent.attach},400);
  const finalUrl = topicUrl+'/ban-cuoi';
  const finalFile = {fileUrl:mastersStudent.attach,giaiTrinh:'Đã chỉnh sửa theo biên bản.'};
  const approveFile = {phienBan:1,ketQua:'DaDuyet',nhanXet:'Đã đối chiếu đủ yêu cầu.'};
  const beforeFinal = await get('Require the final submission', '/mon-hoc/dieu-kien-tot-nghiep/' + mastersStudent.user.maNd,s);
  assert.equal(beforeFinal.tatCaDat,false);
  await post('No graduation before final acceptance','/ho-so/tot-nghiep/'+topic.maDt,auth,
    {soQuyetDinh:'Blocked-'+runId,ngayQuyetDinh:today,fileUrl:adminPdf,daDoiChieu:true},400);
  await post('First revised version',finalUrl,s,finalFile);
  await post('Do not overwrite a pending submission',finalUrl,s,finalFile,400);
  await patch('Advisor requests revision',finalUrl,g,{...approveFile,ketQua:'CanBoSung',nhanXet:'Bổ sung bảng giải trình.'});
  await post('Second revised version',finalUrl,s,{...finalFile,giaiTrinh:'Đã bổ sung giải trình.'});
  await patch('Cannot approve version one',finalUrl,g,approveFile,400);
  await patch('Advisor approves latest version',finalUrl,g,{...approveFile,phienBan:2});
  const versions=await get('Both final versions retained',finalUrl,auth);
  assert.deepEqual(versions.map(x=>x.ketQua),['DaDuyet','CanBoSung']);
  const eligible = await get('Eligibility before graduation decision', '/mon-hoc/dieu-kien-tot-nghiep/' + mastersStudent.user.maNd,s);
  assert.ok(eligible.tatCaDat && !eligible.daCongNhan);
  const graduating = await ask('Tutor distinguishes eligibility and decision', s, 'Em đã đủ điều kiện tốt nghiệp chưa?');
  assert.match(graduating.reply,/Xét tốt nghiệp/);
  const graduationDecision = {
    soQuyetDinh: 'Fixture-' + runId,
    ngayQuyetDinh: today,
    fileUrl: adminPdf,
    daDoiChieu: true,
  };
  const graduationUrl = '/ho-so/tot-nghiep/' + topic.maDt;
  await patch('Reject stale score correction','/mon-hoc/diem',g,{...sharedGrade,diem:4,diemHienTai:7},409);
  await patch('Reject stale initial score','/mon-hoc/diem',g,{...sharedGrade,diem:4,diemHienTai:null},409);
  await patch('Require correction reason', '/mon-hoc/diem', g, { ...sharedGrade, lyDoSua: undefined, diem: 4 }, 400);
  await patch('Disallow unversioned corrections','/mon-hoc/diem',g,{...sharedGrade,diem:4},409);
  await patch('Record failing correction before graduation', '/mon-hoc/diem', g, { ...sharedGrade, diem: 4, diemHienTai:8 });
  await post('Reject graduation when a required grade no longer passes', graduationUrl, auth, graduationDecision, 400);
  await patch('Restore passing grade while transcript remains open', '/mon-hoc/diem', g, {...sharedGrade,diemHienTai:4});
  const request = await post('Prepare graduation review',graduationUrl,auth,graduationDecision);
  assert.equal(request.trangThai,'ChoDuyet');
  const queue = '/ho-so/tot-nghiep';
  assert.ok((await get('Officer queue includes pending review',queue,reviewer)).some(r=>r.maDt===topic.maDt && r.duocDuyet));
  await get('Student cannot list graduation requests',queue,s,403);
  const sentBack = {id:request.id,ketQua:'TraLai',nhanXet:'Cần kiểm tra lại số quyết định.'};
  await post('Only one pending review per learner',graduationUrl,auth,graduationDecision,409);
  await get('Review belongs to the registrar',graduationUrl,s,403);
  assert.equal((await get('Maker sees pending status',graduationUrl,auth)).phieu.duocDuyet,false);
  assert.equal((await get('Second officer sees the file',graduationUrl,reviewer)).phieu.duocDuyet,true);
  await patch('Maker cannot confirm own request',graduationUrl,auth,approve(request.id),403);
  await patch('Return requires a reason',graduationUrl,reviewer,{...sentBack,nhanXet:' '},400);
  await patch('Return graduation for correction',graduationUrl,reviewer,sentBack);
  assert.match((await ask('Explain returned graduation to learner',s,'Em đã đủ điều kiện tốt nghiệp chưa?')).reply,/bổ sung/);
  const current = await post('Resubmit after correction',graduationUrl,auth,graduationDecision);
  assert.notEqual(current.id,request.id);
  await patch('Ignore obsolete review',graduationUrl,reviewer,approve(request.id),409);
  assert.match((await ask('Tutor tracks pending second review',s,'Em đã đủ điều kiện tốt nghiệp chưa?')).reply,/cán bộ thứ hai/);
  await patch('Grade changed after filing','/mon-hoc/diem',g,{...sharedGrade,diem:4,diemHienTai:8});
  await patch('Recheck academic status at approval',graduationUrl,reviewer,approve(current.id),400);
  await patch('Restore grade before decision','/mon-hoc/diem',g,{...sharedGrade,diemHienTai:4});
  const [graduation, correction] = await Promise.all([
    patch('Concurrent graduation decision', graduationUrl, reviewer, approve(current.id), [200, 400]),
    patch('Concurrent correction of a required grade', '/mon-hoc/diem', g, { ...sharedGrade, diem: 4, diemHienTai:8 }, [200, 409]),
  ]);
  if (graduation.maHv === mastersStudent.user.maNd) {
    assert.equal(correction.statusCode, 409);
  } else {
    assert.equal(graduation.statusCode, 400);
    assert.equal(Number(correction.diem), 4);
    await patch('Correct grade before decision', '/mon-hoc/diem', g, {...sharedGrade,diemHienTai:4});
    await patch('Record graduation after correction', graduationUrl, reviewer, approve(current.id));
  }
  assert.equal((await get('Graduated student profile', '/ho-so/hoc-vien/toi', s)).trangThai, 'TotNghiep');
  for (const actor of [g, auth]) {
    await patch('Graduated transcript is read-only', '/mon-hoc/diem', actor, { ...sharedGrade, diem: 2 }, 409);
  }
  assert.ok(!(await get('Completed reviews leave queue',queue,reviewer)).some(r=>r.maDt===topic.maDt));
  const historyRows = await get('Trace grade corrections', '/users/lich-su-hoc-vu?doiTuong=' + mastersStudent.user.maNd, auth);
  assert.ok(historyRows.some(row=>row.loai==='DangKyHocPhan'));
  assert.ok(historyRows.some(row=>row.loai==='HuyDangKyHocPhan'));
  assert.ok(historyRows.some(row => row.loai === 'TotNghiep' && row.sau.sha256.length === 64));
  assert.ok(historyRows.some(row => Number(row.truoc?.diem) === 8 && Number(row.sau.diem) === 4 && row.lyDo === sharedGrade.lyDoSua));
  await get('Academic history is admin only', '/users/lich-su-hoc-vu', s, 403);
  const roster = await get('Locked grades remain visible', '/mon-hoc/' + shared.maMh + '/' + sharedTerm.hocKyNamHoc + '/danh-sach-cham-diem', g);
  const graduate = roster.find((row) => row.maHv === mastersStudent.user.maNd);
  assert.equal(graduate.trangThaiHocVien, 'TotNghiep');
  assert.equal(Number(graduate.diem), 8);
  let pendingReview;
  async function appliedWorkflow(id, quyChe) {
    const student = await enroll('ThacSi',3,id);
    const token = student.accessToken;
    for (const course of [...chosen.map(c=>({maMh:c.maMh,hocKyNamHoc:'HK1_2026-2027'})),sharedTerm]) {
      await post('Applied student takes compulsory course','/mon-hoc/dang-ky',token,course);
      await patch('Applied student completes required credits','/mon-hoc/diem',g,{...course,maHv:student.user.maNd,diem:8});
    }
    const project = await newTopic(student);
    const url = '/de-tai/'+project.maDt;
    await patch('Approve applied project',url+'/trang-thai',g,{trangThai:'DaDuyet'});
    await patch('Record programme and six-credit project',url+'/giao-de-tai',auth,
      {...applied,quyCheDaoTao:quyChe,ngayGiaoDeTai:addCalendarMonths(today,-4)});
    for(const type of ['BanThao','NgoaiNgu','LiemChinh'])
      await evidence(url,type,type==='LiemChinh'?adminPdf:student.attach,type==='LiemChinh'?auth:token);
    if(quyChe==='ChuyenTiep2021'){
      const advice = await ask('Apply recorded project policy to a personal question',token,councilQuestion);
      assert.equal(advice.citations[0]?.dieuKhoan,'Điều 11');
      assert.match(advice.reply,/ít nhất 3 thành viên/);
    }
    await patch('Confirm applied project readiness',url+'/xac-nhan-du-dieu-kien',g,{});
    const thanhVien=[];
    for(const [i,chucDanh] of ['ChuTich','ThuKy','PhanBien1'].entries()){
      const gv = await post('Appoint project examiner','/users',auth,{
        hoTen:'Examiner '+id+i,email:id+i+runId+'@example.test',matKhau:password,vaiTro:'GiangVien',
        hocHam:'Phó Giáo sư',hocVi:'Tiến sĩ',chuyenMon:'Khoa học'});
      thanhVien.push({maGv:gv.maNd,chucDanh,coQuanCt:'TrongCoSoDaoTao'});
    }
    const payload = {maDt:project.maDt,quyChe,capDanhGia:'CapTruong',thanhVien,daKiemTraTieuChuan:true,
      diaDiem:'Phong '+id,ngayBaoVe:new Date(Date.now()+3000).toISOString()};
    await post('Block policy change at scheduling','/hoi-dong',auth,{...payload,
      quyChe:quyChe==='ThongTu53'?'ChuyenTiep2021':'ThongTu53'},400);
    if(quyChe==='ChuyenTiep2021') await post('Require an applied reviewer','/hoi-dong',auth,
      {...payload,thanhVien:[...thanhVien.slice(0,2),{...thanhVien[2],chucDanh:'UyVien'}]},400);
    const board=await post('Schedule applied project with three members','/hoi-dong',auth,payload);
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,Date.parse(payload.ngayBaoVe)-Date.now()+120)));
    const resultUrl='/hoi-dong/'+board.maHd+'/ket-qua';
    const minutes={thanhVienCoMat:thanhVien.map(x=>x.maGv),bienBanUrl:adminPdf,quyetNghi:'TanThanh'};
    if(quyChe==='ChuyenTiep2021') await patch('Require attendance of the reviewer',resultUrl,auth,
      {...minutes,thanhVienCoMat:minutes.thanhVienCoMat.slice(0,2)},400);
    assert.equal((await patch('Close applied session from minutes',resultUrl,auth,minutes)).ketQua,'Thông qua');
    await post('Submit final project',url+'/ban-cuoi',token,{...finalFile,fileUrl:student.attach});
    await patch('Approve final project',url+'/ban-cuoi',g,approveFile);
    const route = '/ho-so/tot-nghiep/'+project.maDt;
    const proposal = await post('Prepare applied graduation',route,auth,{...graduationDecision,soQuyetDinh:id+'-'+runId});
    if (process.argv.includes('--browser') && id==='app26') {
      pendingReview = project.maDt;
      return;
    }
    const results = await Promise.all([0,1].map(()=>patch('Concurrent applied confirmation',route,reviewer,approve(proposal.id),[200,409])));
    assert.equal(results.filter(r=>r.trangThai==='XacNhan').length,1);
    assert.equal(results.filter(r=>r.statusCode===409).length,1);
  }
  await appliedWorkflow('app21','ChuyenTiep2021');
  await appliedWorkflow('app26','ThongTu53');
  const doctoralStudent = await enroll('TienSi', 1, 'phd');
  const ds = doctoralStudent.accessToken;
  const dt = await newTopic(doctoralStudent);
  await patch('Approve PhD topic', '/de-tai/' + dt.maDt + '/trang-thai', g, { trangThai: 'DaDuyet' });
  const planRoute = '/de-tai/' + dt.maDt + '/ke-hoach-dao-tao';
  const plan = { quyCheDaoTao:'ChuyenTiep2021', ngayCongNhan: today, thangChuan: 36, thangToiDa: 72, canCuDaoTao: 'QĐ kiểm thử 01' };
  await patch('Only academic administrator sets training timeline', planRoute, ds, plan, 403);
  await patch('Reject excess legacy period', planRoute, auth, { ...plan, thangToiDa: 73 }, 400);
  const timeline = await patch('Record effective recognition date', planRoute, auth, plan);
  assert.equal(timeline.maximum,addCalendarMonths(today,72));
  assert.equal(timeline.provisional,false);
  await patch('Reject premature doctoral submission',planRoute,auth,{...plan,ngayTrinhLuanAn:today},400);
  const quiz = await ask('Start grounded practice', ds, 'Ôn tập quy chế');
  assert.match(quiz.reply,/Câu 1\/3/);
  const hint = await ask('Ask for a hint without giving the answer',ds,'Gợi ý',quiz.maHt);
  assert.match(hint.reply,/Gợi ý ·/);
  assert.doesNotMatch(hint.reply,/Đáp án đúng|100%/);
  const feedback = await ask('Explain incorrect answer',ds,'A',quiz.maHt);
  assert.match(feedback.reply,/100%/);
  assert.ok(feedback.citations[0].dieuKhoan.includes('Điều 23'));
  await ask('Practice second question',ds,'A',quiz.maHt);
  const result = await ask('Practice final score',ds,'B',quiz.maHt);
  assert.match(result.reply,/Kết quả ôn tập 2\/3/);
  const self = await ask('Personalized defense checklist stays local', ds, 'Em còn thiếu gì để được bảo vệ?');
  assert.match(self.reply, /Điều kiện bảo vệ của bạn/);
  assert.match(self.reply, /Hạn theo dõi/);
  assert.equal(self.citations.length, 0);
  assert.ok(self.reply.includes(timeline.maximum));
  assert.doesNotMatch(self.reply, /\/upload\/|@/);
  const validationUrl='/analytics/doi-chieu-canh-bao';
  await post('Only admin records prospective observations',validationUrl,g,{},403);
  const firstSample=await post('Include eligible low-risk learners before a warning',validationUrl,auth,{});
  assert.ok(firstSample.saved>=1);
  assert.equal((await post('Keep the original prediction for a given period',validationUrl,auth,{})).saved,0);
  const measured=await get('No future outcome is counted early',validationUrl,auth);
  assert.ok(measured.waiting>=1);
  assert.equal(measured.tp+measured.fp+measured.tn+measured.fn,0);
  const supportUrl = '/analytics/ho-tro';
  const payload = {maDt:dt.maDt,maGv:lec.user.maNd,han:addCalendarMonths(today,1),keHoach:'Đối chiếu kết quả kỳ đầu và gửi báo cáo.'};
  await post('Only active warnings can be assigned',supportUrl,auth,payload,400);
  await dataSource.query('UPDATE de_tai SET han_nop_luan_an=$1 WHERE ma_dt=$2',[addCalendarMonths(today,1),dt.maDt]);
  await post('Advisor cannot open own assignment',supportUrl,g,payload,403);
  const created = await post('Open support plan from active warning',supportUrl,auth,payload);
  const step = supportUrl + '/' + created.id;
  await post('Second open plan conflicts',supportUrl,auth,payload,409);
  assert.equal((await get('Support assigned to supervisor',supportUrl,g)).length,1);
  assert.deepEqual(await get('Other examiner has no support assignment',supportUrl,other.accessToken),[]);
  const advice = await ask('Tutor gives assigned next step',ds,'Kế hoạch hỗ trợ của em là gì?');
  assert.ok(advice.reply.includes(payload.keHoach));
  assert.equal(advice.citations.length,0);
  const study = await ask('Study path is based on own cohort',ds,'Lộ trình học tập của em');
  assert.match(study.reply,/bảng điểm và chương trình/);
  assert.match(study.reply,/Registration window/);
  assert.match(study.reply,/còn 1 chỗ/);
  const progress = await post('PhD progress submission', '/tien-do', ds, {
    maDt: dt.maDt,
    noiDung: 'Da nop bao cao tien do kiem thu',
    fileBaoCaoUrl: doctoralStudent.attach,
  });
  const submit = {phienBan:1,thaoTac:'Nop',noiDung:'Đã gửi báo cáo kỳ đầu.',maTd:progress.maTd};
  const accept = {phienBan:2,thaoTac:'XacNhan',noiDung:'Đã đối chiếu báo cáo.'};
  await patch('Learner links report',step,ds,submit);
  await patch('Stale submission refused',step,ds,submit,409);
  await patch('No closure on ungraded report',step,g,accept,400);
  await patch('Advisor requests details',step,g,{...accept,thaoTac:'BoSung',noiDung:'Bổ sung số liệu kỳ đầu.'});
  const pendingAdvice=await ask('Tutor includes advisor feedback',ds,'Em cần làm gì với kế hoạch hỗ trợ?');
  assert.match(pendingAdvice.reply,/Bổ sung số liệu/);
  await patch('Resubmit after revision',step,ds,{...submit,phienBan:3});
  await patch('Supervisor reviews progress', '/tien-do/' + progress.maTd + '/nhan-xet', g, {
    nhanXetGvhd: 'Dat yeu cau fixture',
    diemSo: 8,
    danhGiaKq: 'Dat',
  });
  await patch('No learner self certification',step,ds,{...accept,phienBan:4},403);
  await patch('No unrelated review',step,other.accessToken,{...accept,phienBan:4},403);
  const finished = await patch('Advisor verifies result',step,g,{...accept,phienBan:4});
  assert.equal(finished.trangThai,'HoanTat');
  const [caseHistory]=await get('Compare before and after support',supportUrl+'/'+dt.maDt,ds);
  assert.equal(caseHistory.lichSu.length,5);
  assert.equal(caseHistory.sau.phienBanQuyTac,'HV2');
  assert.equal(caseHistory.truoc.diemRuiRo,caseHistory.sau.diemRuiRo);
  await dataSource.query('UPDATE de_tai SET han_nop_luan_an=NULL WHERE ma_dt=$1',[dt.maDt]);
  // Change only the synthetic sample window to check the four cells of the confusion matrix.
  const mark = async (alert,met) => {
    await dataSource.query(`UPDATE doi_chieu_canh_bao SET ngay_chot=$2::date-3,han_bao_cao=$2::date-1,canh_bao=$3
      WHERE ma_dt=$1`,[dt.maDt,today,alert]);
    await dataSource.query('UPDATE tien_do SET ngay_bao_cao=$2::date-$3::int WHERE ma_td=$1',[progress.maTd,today,met?1:0]);
    return get('Deadline validation '+alert+' '+met,validationUrl,auth);
  };
  assert.equal((await mark(false,true)).tn,1);
  await dataSource.query('UPDATE doi_chieu_canh_bao SET canh_bao_thoi_gian=false WHERE ma_dt=$1',[dt.maDt]);
  const falseAlarm=await mark(true,true);
  assert.equal(falseAlarm.fp,1);
  assert.equal(falseAlarm.addedFalse,1);
  assert.equal(falseAlarm.comparison.extraPrecision,0);
  const paired = await mark(true,false);
  assert.deepEqual([paired.tp,paired.paired,paired.delayed,paired.ruleHits,paired.ruleAlerts],[1,1,1,1,1]);
  assert.equal(paired.comparison.rule.f1,1);
  assert.equal(paired.comparison.time.f1,0);
  assert.equal(paired.comparison.extraPrecision,1);
  assert.equal((await get('Compare only captured cohort',validationUrl+'?khoa=k2026',auth)).paired,1);
  assert.equal((await get('Exclude other cohorts',validationUrl+'?khoa=K-EMPTY',auth)).paired,0);
  await dataSource.query('UPDATE doi_chieu_canh_bao SET canh_bao_thoi_gian=NULL WHERE ma_dt=$1',[dt.maDt]);
  const historical=await get('Historical data is excluded from paired metrics only',validationUrl,auth);
  assert.deepEqual([historical.tp,historical.paired,historical.comparison.rule.f1],[1,0,null]);
  await dataSource.query('UPDATE doi_chieu_canh_bao SET canh_bao_thoi_gian=false WHERE ma_dt=$1',[dt.maDt]);
  assert.equal((await get('Same two-day window',validationUrl+'?khoang=near',auth)).paired,1);
  assert.equal((await get('Do not pool longer lead times',validationUrl+'?khoang=far',auth)).paired,0);
  assert.equal((await mark(false,false)).fn,1);
  await dataSource.query('DELETE FROM doi_chieu_canh_bao WHERE ma_dt=$1',[dt.maDt]);
  const results = await get('Cohort and weighted term breakdown','/analytics/ket-qua-theo-khoa',auth);
  assert.ok(results.groups.some(group=>group.bac==='ThacSi' && group.khoa==='K2026' && group.dungHan>0));
  assert.ok(results.terms.some(term=>term.mau>0 && term.gpa>0));
  await post('Accepted period cannot be counted twice', '/tien-do', ds, {
    maDt: dt.maDt, kyBaoCao: 1, noiDung: 'Duplicate report period fixture', fileBaoCaoUrl: doctoralStudent.attach,
  }, 400);
  const publicationsBefore = await get('Publication cutoff baseline','/analytics/overview',auth);
  await post('Reject future publication dates','/bai-bao',ds,{
    tieuDe:'Synthetic future publication',phanLoai:'Scopus',ngayCongBo:addCalendarMonths(today,1),fileMinhChung:doctoralStudent.attach,
  },400);
  verifiedPaper = await post('PhD publication record', '/bai-bao', ds, {
    tieuDe: 'An academic publication fixture',
    phanLoai: 'TrongNuoc',
    fileMinhChung: doctoralStudent.attach,
  });
  const publicationsAfter = await get('Identify incomplete declarations','/analytics/overview',auth);
  assert.equal(publicationsAfter.soBaiThieuNgay,publicationsBefore.soBaiThieuNgay+1);
  assert.equal(publicationsAfter.ngayChotCongBo,today);
  const completeUrl='/bai-bao/'+verifiedPaper.maBb+'/bo-sung';
  const completed={ngayCongBo:today,vaiTroTacGia:'Tác giả thứ nhất (First Author)'};
  await patch('Advisor cannot complete self-declaration',completeUrl,g,completed,403);
  await patch('Reject future correction',completeUrl,ds,{ngayCongBo:addCalendarMonths(today,1)},400);
  await patch('Require a recognized author role',completeUrl,ds,{vaiTroTacGia:'Không rõ'},400);
  const paperWithDate=await patch('Fill missing publication date and role',completeUrl,ds,completed);
  assert.equal(paperWithDate.ngayCongBo,today);
  assert.equal(paperWithDate.vaiTroTacGia,completed.vaiTroTacGia);
  await patch('Do not overwrite existing metadata',completeUrl,ds,{vaiTroTacGia:'Đồng tác giả'},409);
  const afterCorrection=await get('Restore publication statistics','/analytics/overview',auth);
  assert.equal(afterCorrection.soBaiThieuNgay,publicationsBefore.soBaiThieuNgay);
  const historyPaper=await get('Trace self-declared metadata','/users/lich-su-hoc-vu?doiTuong='+verifiedPaper.maBb,auth);
  assert.equal(historyPaper.filter(row=>row.loai==='BoSungCongBo').length,1);
  const sampleRequest = await post('Submit request without specifying approved topic','/don-hoc-vu',ds,{
    loaiDon:'BaoLuu',soThang:1,lyDo:'Kiểm thử lịch sử đơn',
  });
  assert.equal(sampleRequest.maDt,dt.maDt);
  const requestUrl='/don-hoc-vu/'+sampleRequest.maDon;
  await get('Another student cannot see request',requestUrl,s,403);
  await patch('Record first review',requestUrl+'/gvhd-duyet',g,{yKienGvhd:'Ý kiến ban đầu'});
  const rejected = await patch('Return incomplete request',requestUrl+'/tu-choi',auth,{lyDoTuChoi:'Thiếu hồ sơ'});
  assert.equal(rejected.yKienGvhd,'Ý kiến ban đầu');
  assert.equal(rejected.lyDoTuChoi,'Thiếu hồ sơ');
  assert.equal(rejected.ngayDuyet,today);
  assert.ok(rejected.nguoiDuyet);
  assert.ok(rejected.hocVien.nguoiDung.hoTen && !rejected.hocVien.nguoiDung.email);
  await patch('Prevent rewriting decision',requestUrl+'/tu-choi',auth,{lyDoTuChoi:'Ghi đè'},409);
  const trail = await get('Trace three request events','/users/lich-su-hoc-vu?doiTuong='+sampleRequest.maDon,auth);
  assert.deepEqual(trail.map(row=>row.loai).sort(),['NopDonHocVu','TuChoiDonHocVu','XacNhanDonHocVu']);
  assert.ok(!JSON.stringify(trail).includes('Thiếu hồ sơ'));
  const startLeave = await post('PhD leave submission', '/don-hoc-vu', ds, {
    maDt: dt.maDt,
    loaiDon: 'BaoLuu',
    soThang: 2,
    lyDo: 'Fixture academic leave',
    fileDinhKemUrl: doctoralStudent.attach,
  });
  await patch('Supervisor endorses leave', '/don-hoc-vu/' + startLeave.maDon + '/gvhd-duyet', g, {
    yKienGvhd: 'Endorsed fixture',
  });
  await patch('Admin records leave decision', '/don-hoc-vu/' + startLeave.maDon + '/admin-duyet', auth, {
    quyetDinhSo: 'FixtureLeave-' + runId, ghiChu:'Ghi chú quyết định',
  });
  const approvedRequest = await get('Student sees both approval notes','/don-hoc-vu/'+startLeave.maDon,ds);
  assert.equal(approvedRequest.ghiChuDuyet,'Ghi chú quyết định');
  assert.equal(approvedRequest.yKienGvhd,'Endorsed fixture');
  assert.equal(
    (await get('PhD profile after approved leave', '/ho-so/hoc-vien/toi', ds)).trangThai,
    'BaoLuu',
  );
  const leaveAdvice=await ask('Guide learners on leave before class registration',ds,'Em nên đăng ký môn nào?');
  assert.match(leaveAdvice.reply,/đang bảo lưu/);
  assert.doesNotMatch(leaveAdvice.reply,/Ưu tiên môn bắt buộc/);
  const reentry = await post('PhD requests return to study', '/don-hoc-vu', ds, {
    maDt: dt.maDt, loaiDon: 'QuayLaiHoc', soThang: 0, lyDo: 'Return from academic leave',
    fileDinhKemUrl: doctoralStudent.attach,
  });
  const reentryUrl = '/don-hoc-vu/' + reentry.maDon;
  await patch('Supervisor endorses return to study', reentryUrl + '/gvhd-duyet', g, { yKienGvhd: 'Endorsed' });
  await patch('Admin records re-enrollment decision', reentryUrl + '/admin-duyet', auth, {
    quyetDinhSo: 'FixtureReturn-' + runId,
  });
  const returned = await get('Student status after return', '/ho-so/hoc-vien/toi', ds);
  assert.equal(returned.trangThai, 'DangHoc');
  assert.equal(returned.tongSoThangBaoLuu, 2);
  assert.equal(returned.soNgayBaoLuuThucTe, 0);
  assert.equal(returned.thieuLichSuBaoLuu, false);
  for (const report of ['predictive-risk', 'sla-warnings']) {
    const rows = await get('Verify actual leave on ' + report, '/analytics/' + report, auth);
    const row = rows.find((item) => item.mshv === returned.mshv);
    assert.equal(row.soNgayBaoLuuThucTe, 0);
    assert.equal(row.thieuLichSuBaoLuu, false);
  }
  const exportRoute='/analytics/export';
  await get('Lecturer cannot download identified reports',exportRoute+'?scope=detail',g,403);
  await get('Learner cannot download deadline list',exportRoute+'?scope=deadlines',ds,403);
  await get('Reject unknown reporting scope',exportRoute+'?scope=anything',auth,400);
  const aggregate=await get('Default report excludes personal rows',exportRoute,auth);
  assert.equal(aggregate.scope,'summary');
  assert.ok(!('slaWarnings' in aggregate) && !('predictiveRisk' in aggregate));
  assert.ok(!JSON.stringify(aggregate).includes(returned.mshv));
  const detail=await get('Request identifiable records explicitly',exportRoute+'?scope=detail',auth);
  assert.ok(detail.predictiveRisk.some(row=>row.mshv===returned.mshv));
  assert.equal(Object.values(aggregate.totals.risk).reduce((a,b)=>a+b,0),detail.predictiveRisk.length);
  const deadlines=await get('Deadline export omits risk records',exportRoute+'?scope=deadlines',auth);
  assert.ok(!('predictiveRisk' in deadlines));
  assert.equal(Object.values(aggregate.totals.deadlines).reduce((a,b)=>a+b,0),deadlines.slaWarnings.length);
  const accessLog=await get('Trace report delivery without storing its contents','/users/lich-su-hoc-vu?doiTuong='+detail.reportId,auth);
  assert.equal(accessLog[0].sau.scope,'detail');
  assert.ok(!JSON.stringify(accessLog).includes(returned.mshv));
  const phdTopic = '/de-tai/' + dt.maDt;
  const requiredCourses = courses.filter((course) => course.maCn === 1 && course.loaiHp === 'BatBuoc');
  assert.ok(requiredCourses.length);
  await patch('Configure doctoral coursework', '/chuyen-nganh/1/hoc-phan', auth, {
    soTinChiHocPhan: requiredCourses.reduce((total, course) => total + course.soTinChi, 0),
  });
  for (const course of requiredCourses) {
    const registration = { maMh: course.maMh, hocKyNamHoc: 'HK1_2026-2027' };
    await post('Doctoral course registration', '/mon-hoc/dang-ky', ds, registration);
    await post('Doctoral course assignment', '/mon-hoc/phan-cong', auth, { ...registration, maGv: lec.user.maNd });
    await patch('Doctoral course grade', '/mon-hoc/diem', g, { ...registration, maHv: doctoralStudent.user.maNd, diem: 8 });
  }
  await post('Doctoral shared course registration', '/mon-hoc/dang-ky', ds, sharedTerm);
  await patch('Doctoral shared course grade', '/mon-hoc/diem', g, { ...sharedTerm, maHv: doctoralStudent.user.maNd, diem: 8 });
  await evidence(phdTopic, 'BanThao', doctoralStudent.attach, ds);
  await evidence(phdTopic, 'NgoaiNgu', doctoralStudent.attach, ds);
  await evidence(phdTopic, 'LiemChinh', adminPdf, auth);
  await evidence(phdTopic, 'CongBo', adminPdf, auth);
  async function doctoralPanel(level, roles) {
    const participants = [];
    for (const [i, role] of roles.entries()) {
      const email = level.toLowerCase() + i + '-' + runId + '@example.test';
      const person = await post('Create doctoral examiner', '/users', auth, {
        hoTen: 'Giang vien ' + level + ' ' + i, email, matKhau: password, vaiTro: 'GiangVien',
        hocHam: 'Phó Giáo sư', hocVi: 'Tiến sĩ', chuyenMon: 'Khoa hoc',
      });
      participants.push({ person, role, email, external: i >= 3 });
    }
    const date = new Date(Date.now() + 2500);
    const council = await post('Schedule doctoral ' + level, '/hoi-dong', auth, {
      maDt: dt.maDt, capDanhGia: level, ngayBaoVe: date.toISOString(), diaDiem: 'Phong ' + level,
      quyChe: 'ChuyenTiep2021', daKiemTraTieuChuan: true,
      thanhVien: participants.map(({person, role, external}) => ({
        maGv: person.maNd, chucDanh: role, coQuanCt: external ? 'Truong doi tac' : 'TrongCoSoDaoTao',
      })),
    });
    await new Promise((resolve) => setTimeout(resolve, Math.max(0, date.getTime() - Date.now() + 100)));
    const councilUrl = '/hoi-dong/' + council.maHd;
    if (level === 'CapTruong') {
      for (const {email} of participants) {
        const {accessToken} = await post('Examiner signs in', '/auth/login', null, {email, matKhau: password}, 200);
        await post('Submit individual doctoral vote', councilUrl + '/cham-diem', accessToken, {
          ...grades, quyetNghi: 'TanThanh',
        });
      }
    }
    const result = await patch('Close doctoral ' + level, councilUrl + '/ket-qua', auth, {
      thanhVienCoMat: participants.map(({person}) => person.maNd), bienBanUrl: adminPdf, quyetNghi: 'TanThanh',
    });
    assert.equal(result.ketQua, 'Thông qua');
  }
  await doctoralPanel('CoSo', ['ChuTich', 'ThuKy', 'UyVien']);
  const recognized = addCalendarMonths(today,-25);
  await dataSource.query('UPDATE hoc_vien SET ngay_nhap_hoc=$1,ngay_cong_nhan=$1,ngay_thong_bao_tuyen_sinh=$1 WHERE ma_hv=$2',[recognized,doctoralStudent.user.maNd]);
  await dataSource.query(`INSERT INTO tien_do(ma_dt,lan_bao_cao,ky_bao_cao,ngay_bao_cao,noi_dung,danh_gia_kq,nguoi_duyet,ngay_duyet)
    SELECT $1,100+i,i,$2,'Kỳ mô phỏng','Dat',$3,now() FROM generate_series(2,4) i`,[dt.maDt,today,lec.user.maNd]);
  await post('Require formal submission before independent review',phdTopic+'/minh-chung-bao-ve',auth,{loai:'PhanBien',fileUrl:adminPdf},400);
  await patch('Record doctoral submission before independent review',planRoute,auth,{...plan,ngayCongNhan:recognized,ngayTrinhLuanAn:today});
  await evidence(phdTopic, 'PhanBien', adminPdf, auth);
  const phdChecklist = await get('Doctoral checklist hides confidential reviewer record', phdTopic + '/dieu-kien-bao-ve', ds);
  assert.equal(phdChecklist.duDieuKien, true);
  assert.equal(phdChecklist.tieuChi.find(row=>row.id==='CongBo').evidence.maBb, verifiedPaper.maBb);
  assert.equal(phdChecklist.tieuChi.find((entry) => entry.id === 'PhanBien').evidence.fileUrl, undefined);
  await patch('Confirm doctoral defense readiness', phdTopic + '/xac-nhan-du-dieu-kien', g, {});
  // Advance the academic timeline of the isolated fixture without moving the JWT or PostgreSQL clocks.
  // Four reports were due when readiness was confirmed; five are due on the day of scheduling.
  await dataSource.query('UPDATE hoc_vien SET ngay_nhap_hoc = $1, ngay_cong_nhan = $1, ngay_thong_bao_tuyen_sinh = LEAST(ngay_thong_bao_tuyen_sinh, $1::date) WHERE ma_hv = $2',
    [addCalendarMonths(today, -31), doctoralStudent.user.maNd]);
  await dataSource.query('UPDATE de_tai SET ngay_trinh_luan_an = $1 WHERE ma_dt = $2',
    [addCalendarMonths(today, -2), dt.maDt]);
  const frozen = await get('Reporting periods stop at formal submission even if confirmation comes later', phdTopic + '/dieu-kien-bao-ve', ds);
  assert.equal(frozen.tieuChi.find(row => row.id === 'TienDo').dat, true);
  await doctoralPanel('CapTruong', ['ChuTich', 'ThuKy', 'PhanBien1', 'PhanBien2', 'UyVien']);
  await post('Submit final doctoral version',phdTopic+'/ban-cuoi',ds,{...finalFile,fileUrl:doctoralStudent.attach});
  await patch('Approve final doctoral version',phdTopic+'/ban-cuoi',g,approveFile);
  const doctoralProposal = await post('Prepare doctoral graduation', '/ho-so/tot-nghiep/' + dt.maDt, auth, {
    soQuyetDinh: 'PhD-' + runId, ngayQuyetDinh: today, fileUrl: adminPdf, daDoiChieu: true,
  });
  await patch('Confirm doctoral graduation','/ho-so/tot-nghiep/'+dt.maDt,reviewer,approve(doctoralProposal.id));
  assert.equal((await get('Graduated doctoral profile', '/ho-so/hoc-vien/toi', ds)).trangThai, 'TotNghiep');
  const chat = await post('AI consults 2026 transition rules', '/ai-tutor/chat', ds, {
    cauHoi: 'Theo Thông tư 53/2026, điều khoản chuyển tiếp áp dụng cho những khóa nào?',
  });

  assert.ok(chat.citations.some((source) => source.soHieu === '95/2026/TT-BGDĐT'));
  assert.ok(chat.citations.length > 0);
  const history = await get('List saved conversations', '/ai-tutor/hoi-thoai', ds);
  assert.ok(history.every((item,index)=>item.capNhatLuc && (!index || history[index-1].capNhatLuc >= item.capNhatLuc)));
  const saved = await get('Open saved conversation', '/ai-tutor/hoi-thoai/' + chat.maHt, ds);
  assert.equal(history.find((item) => item.maHt === chat.maHt)?.soTinNhan, saved.length);
  assert.equal(saved.length, 2);
  await get('Conversation visible only to its owner', '/ai-tutor/hoi-thoai/' + chat.maHt, s, 404);
  const privacyTurn = await ask('Redact contact details in saved questions', ds,
    'demo+panel@example.test, 090 123 4567. Em muốn hỏi về quy chế học vụ.');
  const privacyMessages = await get('Read masked text','/ai-tutor/hoi-thoai/'+privacyTurn.maHt,ds);
  const privacyTitle = (await get('List masked titles','/ai-tutor/hoi-thoai',ds)).find(row=>row.maHt===privacyTurn.maHt);
  for(const entry of [privacyMessages[0].noiDung, privacyTitle.chuDe]){
    assert.ok(entry.includes('[ĐÃ ẨN EMAIL]') && entry.includes('[ĐÃ ẨN SỐ ĐIỆN THOẠI]'));
    assert.doesNotMatch(entry,/example\.test|090 123/);
  }
  const mastersCouncil = await ask('Masters council uses recorded policy', s, councilQuestion);
  assert.deepEqual(mastersCouncil.citations.map((item) => item.soHieu), ['23/2021/TT-BGDĐT']);
  const doctoralCouncil = await ask('Doctoral council uses recorded policy', ds, councilQuestion);
  assert.deepEqual(doctoralCouncil.citations.map((item) => item.dieuKhoan), ['Điều 16']);
  const nextCouncil = await ask('Explicit request for 2026 doctoral council', ds,
    'Hội đồng tiến sĩ theo TT 53 cần bao nhiêu thành viên?', doctoralCouncil.maHt);
  assert.deepEqual(nextCouncil.citations.map((item) => item.dieuKhoan), ['Điều 23 và Điều 25']);
  const stream = await fetch(apiBase + '/ai-tutor/chat/stream', {
    method: 'POST', headers: { Authorization: 'Bearer ' + ds, 'Content-Type': 'application/json' },
    body: JSON.stringify({ maHt: nextCouncil.maHt, cauHoi: 'Thế còn lần hai thì sao?' }),
  });
  assert.equal(stream.status, 201);
  const events = (await stream.text()).split('\n').filter((line) => line.startsWith('data: {'))
    .map((line) => JSON.parse(line.slice(6)));
  assert.equal(events[0].safeQuestion,'Thế còn lần hai thì sao?');
  assert.deepEqual(events[0].citations.map((item) => item.dieuKhoan), ['Điều 23 và Điều 25']);
  assert.match(events.find((event) => event.done).reply, /đánh giá lại một lần trong 6 tháng/i);
  console.log(++count, 'Streamed follow-up stays on council reassessment', stream.status);
  // Check both transport paths. A previous citation must never be replayed
  // for an unrelated local request, including in the first SSE event.
  const scopeCases = require('./test/tutor-scope.json');
  const scopeResults = [];
  for (const row of scopeCases) {
    const answer = await ask('Tutor evidence ' + row.id, ds, row.question);
    const ids = answer.citations.map(item => item.id);
    if (row.expected) assert.equal(ids[0], row.expected, row.id);
    else assert.deepEqual(ids, [], row.id);
    if (Number(row.id.slice(1)) >= 13) {
      assert.match(answer.reply, /Chưa tìm được điều khoản/);
      assert.doesNotMatch(answer.reply, /TT-BGDĐT|Điều \d+/i);
    }
    scopeResults.push({ id:row.id, citations:ids });
  }
  console.log('Tutor evidence matched:', JSON.stringify(scopeResults));
  const challenge = require('./test/tutor-challenge.json');
  for (const row of challenge.concat(require('./test/tutor-transfer.json'))) {
    const answer = await ask('Tutor challenge ' + row.id, ds, row.question);
    assert.deepEqual(answer.citations.map(item => item.id), row.expected ? [row.expected] : [], row.id);
    for (const term of row.terms) assert.ok(answer.reply.toLowerCase().includes(term), row.id + ' thiếu ' + term);
    if (row.id==='K07') assert.match(answer.reply, /Tiến độ/);
    else if (!row.expected) assert.match(answer.reply, /chưa|không thể/i);
  }
  const mixedStream = await fetch(apiBase + '/ai-tutor/chat/stream', {
    method:'POST', headers:{Authorization:'Bearer '+ds,'Content-Type':'application/json'},
    body:JSON.stringify({cauHoi:challenge[24].question})
  });
  assert.equal(mixedStream.status,201);
  const mixedFrames = (await mixedStream.text()).split('\n').filter(line=>line.startsWith('data: {')).map(line=>JSON.parse(line.slice(6)));
  const mixedAnswer = mixedFrames.find(e=>e.done);
  assert.deepEqual(mixedFrames[0].citations.map(c=>c.id), [challenge[24].expected]);
  assert.match(mixedAnswer.reply,/6 tháng[\s\S]*xác nhận riêng[\s\S]*địa chỉ/);
  const savedMixed = await get('Reopen mixed answer','/ai-tutor/hoi-thoai/'+mixedAnswer.maHt,ds);
  assert.equal(savedMixed.at(-1).noiDung,mixedAnswer.reply);
  assert.deepEqual(savedMixed.at(-1).citations.map(c=>c.id),[challenge[24].expected]);
  assert.equal(savedMixed.at(-2).noiDung,challenge[24].question);
  console.log(++count,'Compound question, local guidance and exact citation agree over SSE',mixedStream.status);
  const follow = await fetch(apiBase + '/ai-tutor/chat/stream', {
    method: 'POST', headers: {Authorization:'Bearer '+ds,'Content-Type':'application/json'},
    body: JSON.stringify({maHt: nextCouncil.maHt, cauHoi:'Vậy số phòng tiếp nhận bản cứng là bao nhiêu?'})
  });
  assert.equal(follow.status,201);
  const gaps = (await follow.text()).split('\n').filter(line=>line.startsWith('data: {')).map(line=>JSON.parse(line.slice(6)));
  assert.deepEqual(gaps[0].citations,[]);
  assert.match(gaps.find(e=>e.done).reply,/nơi tiếp nhận/);
  console.log(++count,'Streamed local request has no inherited source',follow.status);
  const savedGap=await get('Reopen local clarification','/ai-tutor/hoi-thoai/'+nextCouncil.maHt,ds);
  assert.deepEqual(savedGap.at(-1).citations,[]);
  assert.match(savedGap.at(-1).noiDung,/nơi tiếp nhận/);
  const switched = await ask('New topic overrides previous council and degree', ds,
    'Theo TT 23, học viên thạc sĩ có được bảo lưu không?', nextCouncil.maHt);
  assert.equal(switched.citations[0].dieuKhoan, 'Điều 13');
  await post(
    'Screening requires admin',
    '/analytics/plagiarism-check',
    ds,
    { text: 'Van ban mau de kiem tra quyen su dung cong cu.' },
    403,
  );
  const screening = await post('Admin screens internal titles', '/analytics/plagiarism-check', auth, {
    text: 'Van ban mau de kiem tra su tuong dong trong kho tieu de.',
  });
  assert.equal(typeof screening.matchedSentenceRate, 'number');
  for (const report of ['overview', 'majors', 'sla-warnings', 'progress-defense-correlation']) {
    await get('Analytics ' + report, '/analytics/' + report, auth);
  }
  await post(
    'Reject wrong password',
    '/auth/login',
    null,
    { email: 'sv1@example.test', matKhau: 'Bad-login-123!' },
    401,
  );
  await get('Student notifications', '/notification', ds);
  const laterCourse = await post('Revise curriculum for a later intake', '/mon-hoc', auth,
    { tenMh: 'New cohort requirement ' + runId, soTinChi: 4, loaiHp: 'BatBuoc', maCn: 3 });
  await patch('Change credits for upcoming cohorts', '/chuyen-nganh/3/hoc-phan', auth, { soTinChiHocPhan: 41 });
  const requirements = async (id) => (await get('Read cohort requirements', '/mon-hoc/dieu-kien-tot-nghiep/' + id, auth)).dieuKienList[0];
  assert.equal((await requirements(mastersStudent.user.maNd)).dat, true);
  for (const [index, khoaHoc] of ['K2026', 'K2027'].entries()) {
    const other = await post('Enroll a learner under the applicable curriculum', '/users', auth, {
      email: 'cohort' + index + runId + '@example.test', hoTen: 'Fixture cohort ' + index,
      vaiTro: 'HocVien', mshv: 'C' + index + runId, trinhDo: 'ThacSi', maChuyenNganh: 3, khoaHoc,
    });
    const rule = await requirements(other.maNd);
    assert.equal(rule.chi_tiet.includes(laterCourse.tenMh), index === 1);
    assert.equal(rule.chi_tiet.includes('/41 tín chỉ'), index === 1);
  }
  const learnerCatalog = await get('Course labels follow the learner cohort', '/mon-hoc/chuong-trinh/toi', s);
  assert.equal(learnerCatalog.find(course => course.maMh === laterCourse.maMh).batBuocTheoKhoa, false);
  assert.equal(learnerCatalog.find(course => course.maMh === shared.maMh).batBuocTheoKhoa, true);
  const replacement = 'New-' + randomUUID();
  await call('Graduated registration is frozen',409,'/mon-hoc/dang-ky/'+shared.maMh+'/'+sharedTerm.hocKyNamHoc,
    {auth:s,method:'DELETE'});
  const graduateStatus = '/users/'+doctoralStudent.user.maNd+'/trang-thai';
  const lockedGraduate = await patch('Lock graduate login',graduateStatus,auth,{trangThai:'Locked'});
  assert.equal(lockedGraduate.trangThai,'Locked');
  assert.equal(lockedGraduate.daTotNghiep,true);
  assert.equal((await patch('Restore graduate login',graduateStatus,auth,{trangThai:'Active'})).daTotNghiep,true);
  await get('Unlock does not revive expired session','/auth/me',ds,401);
  const resetResult = await post('Reset masters learner password', '/users/' + mastersStudent.user.maNd + '/reset-password', auth, { newPassword: replacement });
  await get('Invalidate the earlier login after reset', '/auth/me', s, 401);
  assert.equal(JSON.stringify(resetResult).includes(replacement),false);
  // The browser signs in with the replacement password in the integrated run.
  if (!process.argv.includes('--browser')) {
    const fresh = await post('Sign in with replacement password', '/auth/login', null,
      { email: 'msc-' + runId + '@example.test', matKhau: replacement }, 200);
    await get('Accept the new session', '/auth/me', fresh.accessToken);
    await post('Sign out on all devices', '/auth/logout', fresh.accessToken, {}, 204);
    await get('Require sign-in after logout', '/auth/me', fresh.accessToken, 401);
  }
  const pairedTrial = require('./test/paired-outcomes.cjs');
  await pairedTrial.seedPairedOutcomes(dataSource,today,adm.user.maNd);
  pairedTrial.checkPairedOutcomes(await get('Cohort comparison on known outcomes',validationUrl+'?khoa=K-MAU12&khoang=near',auth));
  assert.equal((await get('No spill between prediction horizons',validationUrl+'?khoa=K-MAU12&khoang=mid',auth)).paired,0);
  return { pendingReview, sharedCourse: shared.tenMh, graduateId: mastersStudent.user.maNd,
    studentEmail: 'msc-' + runId + '@example.test', studentPassword: replacement, failedCourse: base.tenMh };
}

async function main() {
  const pg = new Client({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USER || 'qldt_dev',
    password: process.env.DB_PASSWORD,
    database: 'postgres',
  });
  const scratch = mkdtempSync(path.join(tmpdir(), 'qldt-e2e-'));
  let app;
  let created = false;
  try {
    await pg.connect();
    await pg.query('CREATE DATABASE "' + database + '"');
    created = true;
    Object.assign(process.env, {
      DB_NAME: database,
      DB_MIGRATIONS_RUN: 'true',
      NODE_ENV: 'test',
      JWT_SECRET: randomUUID() + randomUUID(),
      UPLOAD_DIR: scratch,
      OPENROUTER_API_KEY: '', REQUIRE_OPEN_SECTION: 'false', TUTOR_EXTERNAL_ENABLED:'false',
    });
    const fromRelease = process.argv.includes('--from-release');
    const fromControls=process.argv.includes('--from-controls');
    const upgrading = fromControls || fromRelease || process.argv.includes('--upgrade');
    let priorGrades;
    const gradesSql = 'SELECT ma_hv,ma_mh,hoc_ky_nam_hoc,diem,trang_thai FROM dangky_monhoc WHERE diem IS NOT NULL ORDER BY 1,2,3';
    const seed = readFileSync(path.join(__dirname, '../database/seed.sql'), 'utf8');
    if (upgrading) {
      const { DataSource } = require('typeorm');
      const { dataSourceOptions } = require('./dist/config/data-source');
      // Version 179 is the original 03/12 schema. Keep the older seven-migration fixture too.
      const previous = new DataSource({ ...dataSourceOptions,
        migrations: [path.join(__dirname, 'dist/migrations/', fromControls ? '{17[1-9],180}*.js' : fromRelease ? '17[1-9]*.js' : '17[1-7]*.js').replaceAll('\\', '/')] });
      await previous.initialize();
      try {
        assert.equal((await previous.runMigrations()).length, fromControls ? 10 : fromRelease ? 9 : 7);
        await previous.transaction(manager => manager.query(seed));
        priorGrades = await previous.query(gradesSql);
        assert.ok(priorGrades.length);
      } finally { await previous.destroy(); }
    }
    const { bootstrap } = require('./dist/main');
    app = await bootstrap(0, '127.0.0.1');
    const dataSource = app.get(require('typeorm').DataSource);
    if (!upgrading) await dataSource.transaction(manager => manager.query(seed));
    if (upgrading) {
      assert.deepEqual(await dataSource.query(gradesSql), priorGrades);
      const [snapshot] = await dataSource.query(`SELECT
        (SELECT count(*)::int FROM dangky_monhoc WHERE diem IS NOT NULL AND nguong_dat=5.0) AS retained,
        (SELECT count(*)::int FROM tien_do WHERE ky_bao_cao IS NULL) AS historical`);
      if(!fromControls) assert.equal(snapshot.retained,priorGrades.length);
      const [missingCredits]=await dataSource.query('SELECT count(*)::int AS count FROM dangky_monhoc WHERE tin_chi_dang_ky IS NULL');
      assert.equal(missingCredits.count,0);
      assert.ok(snapshot.historical>0);
      console.log('Migration checks passed from', fromControls ? 180 : fromRelease ? 179 : 177, snapshot);
    }
    const [baseline] = await dataSource.query(`
      SELECT mon_bat_buoc AS courses FROM chuong_trinh_khoa WHERE ma_cn = 3 AND khoa = 'k2025'
    `);
    assert.ok(baseline.courses.some(course => course.maMh === 9), 'The seeded cohort retains its required course');
    const [catalog] = await dataSource.query(
      "SELECT count(DISTINCT ma_tl)::int AS documents, count(*)::int AS chunks FROM tailieu_chunk_vector",
    );
    assert.equal(catalog.documents, 4);
    assert.ok(catalog.chunks >= 19);
    if (process.env.E2E_REQUIRE_PGVECTOR === '1') {
      const [row] = await dataSource.query(
        'SELECT count(*)::int AS indexed FROM tailieu_chunk_vector WHERE embedding IS NOT NULL',
      );
      assert.ok(row.indexed > 0, 'pgvector index must contain indexed documents');
    }
    apiBase = (await app.getUrl()) + '/api/v1';
    const workflowsStarted = Date.now();
    const browserFixture = await testWorkflows(dataSource);
    await require('./test/academic-regression').checkAcademicRules(app, dataSource);
    console.log('E2E passed: ' + count + ' HTTP checks.');
    if (process.argv.includes('--browser')) {
      await require('../demo-win/case-study.cjs').seedCase(dataSource);
      const { checkBrowser } = await import('../frontend/test/browser-smoke.mjs');
      await checkBrowser(await app.getUrl(), { ...browserFixture, workflowsStarted });
    }
    if (process.argv.includes('--sla-benchmark')) {
      await require('./test/sla-benchmark').checkSlaQueryBudget(app, dataSource);
    }
  } finally {
    try {
      if (app) {
        // Close any remaining browser-proxy SSE connection before waiting for Nest shutdown.
        app.getHttpServer().closeAllConnections();
        await app.close();
      }
      if (created) await pg.query('DROP DATABASE "' + database + '" WITH (FORCE)');
    } finally {
      await pg.end();
      if (path.dirname(scratch) === tmpdir() && path.basename(scratch).startsWith('qldt-e2e-')) {
        rmSync(scratch, { recursive: true, force: true });
      }
    }
  }
}

module.exports = { runWorkflows:main };
if (require.main===module) main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
