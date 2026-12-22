// Executed only by the disposable PostgreSQL database in e2e_real_test.js.
const assert = require('node:assert/strict');
const { DeTaiService } = require('../dist/de-tai/de-tai.service');
const { UsersService } = require('../dist/users/users.service');
const { AnalyticsService } = require('../dist/analytics/analytics.service');
const { DefenseReadinessService } = require('../dist/de-tai/defense-readiness.service');
const { addCalendarMonths, dateInVietnam } = require('../dist/common/academic-dates');

exports.checkAcademicRules = async function (app, db) {
  const topics = app.get(DeTaiService);
  const users = app.get(UsersService);
  const analytics = app.get(AnalyticsService);
  const readiness = app.get(DefenseReadinessService);
  const createUser = async (id,role) => {
    const [{ma_nd}] = await db.query(
      'INSERT INTO nguoi_dung(ho_ten,email,mat_khau_hash,vai_tro) VALUES ($1,$2,$3,$4) RETURNING ma_nd',
      [id,id+'@example.invalid','fixture',role]);
    return ma_nd;
  };
  const supervisors = [];
  for (const code of ['GV-A','GV-B']) {
    const id = await createUser(code,'GiangVien');
    await db.query("INSERT INTO giang_vien(ma_gv,hoc_vi) VALUES ($1,'TSKH')",[id]);
    supervisors.push(id);
  }
  const today = dateInVietnam();
  const createStudent = async (code,doctoral=false) => {
    const id = await createUser(code,'HocVien');
    await db.query('INSERT INTO hoc_vien(ma_hv,mshv,ma_chuyen_nganh,trinh_do,khoa_hoc,ngay_nhap_hoc) VALUES ($1,$2,$3,$4,$5,$6)',
      [id,code,doctoral ? 1 : 3,doctoral ? 'TienSi' : 'ThacSi','K-RULES',addCalendarMonths(today,-60)]);
    return id;
  };
  const gradeStudent = await createStudent('MA-GRADE');
  await db.query("INSERT INTO quy_che_diem_khoa VALUES (3,'k-rules',5.0,'QĐ kiểm thử 01')");
  await db.query("INSERT INTO dangky_monhoc(ma_hv,ma_mh,hoc_ky_nam_hoc) VALUES ($1,9,'HK1_2025-2026')",[gradeStudent]);
  await db.query("UPDATE quy_che_diem_khoa SET nguong_dat=5.5, can_cu='QĐ kiểm thử 02' WHERE khoa='k-rules'");
  await db.query("INSERT INTO dangky_monhoc(ma_hv,ma_mh,hoc_ky_nam_hoc) VALUES ($1,9,'HK2_2025-2026')",[gradeStudent]);
  const rules = await db.query('SELECT nguong_dat,can_cu_diem FROM dangky_monhoc WHERE ma_hv=$1 ORDER BY hoc_ky_nam_hoc',[gradeStudent]);
  assert.deepEqual(rules.map(r=>[Number(r.nguong_dat),r.can_cu_diem]),[[5,'QĐ kiểm thử 01'],[5.5,'QĐ kiểm thử 02']]);
  const registration = app.get(require('../dist/mon-hoc/mon-hoc.service').MonHocService);
  const section = (await registration.sections()).find(row=>row.hocKyNamHoc==='HK3_2026-2027' && row.siSo===1);
  assert.ok(section);
  const seats = await Promise.allSettled([gradeStudent,await createStudent('MA-SEAT')].map((id,i)=>
    registration.dangKyHocPhan(id, {maMh:section.maMh,hocKyNamHoc:i ? 'HK3 (2026-2027)' : section.hocKyNamHoc})));
  assert.equal(seats.filter(s=>s.status==='fulfilled').length,1);
  assert.match(seats.find(s=>s.status==='rejected').reason.message,/đủ sĩ số/);
  assert.equal((await registration.sections()).find(row=>row.maMh===section.maMh && row.hocKyNamHoc===section.hocKyNamHoc).daDangKy,1);
  const [first,second] = supervisors;
  const supervisor = {maNd:first,vaiTro:'GiangVien'};
  const approve = t => topics.updateTrangThai(t.maDt,{trangThai:'DaDuyet'},supervisor);
  const propose = (id,co) => topics.create(id,{tenDt:'Hồ sơ kiểm thử ' + id,maGvhd:first,maGvhd2:co});
  for(let i=1;i<=5;i++) await approve(await propose(await createStudent('MA-R'+i), i === 5 ? second : undefined));
  const offers = [await propose(await createStudent('MA-R6'),second),await propose(await createStudent('MA-R7'),second)];
  const decisions = await Promise.allSettled(offers.map(approve));
  assert.equal(decisions.filter(row => row.status === 'fulfilled').length, 1);
  assert.match(decisions.find(row => row.status === 'rejected').reason.message,/giới hạn tối đa/);
  await assert.rejects(propose(await createStudent('MA-R8')), /giới hạn tối đa/);
  const loads = await users.findGiangVienForSelect();
  const advisor = loads.find(g=>g.maGv===first);
  assert.equal(advisor.soThacSiDangHd,5);
  assert.equal(advisor.hanMucToiDa,5);
  assert.equal(loads.find(g=>g.maGv===second).soThacSiDangHd,1);
  assert.ok((await analytics.getSupervisorWorkload()).some(w=>w.hocHamVi.includes('Thạc sĩ') && w.soDatTran >= 1));
  const id = await createStudent('TS-R1',true);
  const doctoral = await approve(await propose(id));
  await assert.rejects(users.update(id,{trinhDo:'ThacSi'}), /đã có dữ liệu học vụ/);
  await db.query(`INSERT INTO tien_do(ma_dt,lan_bao_cao,ky_bao_cao,ngay_bao_cao,noi_dung)
    SELECT $1,i,i,$2,'Kỳ '||i FROM generate_series(1,10) i`,[doctoral.maDt,today]);
  await db.query(`INSERT INTO bai_bao_khoa_hoc(ma_hv,tieu_de,phan_loai,ngay_cong_bo)
    SELECT $1,'Công bố '||i,'Scopus',$2 FROM generate_series(1,2) i`,[id,today]);
  const row = (await analytics.getPredictiveRiskAnalysis()).find(r=>r.maHv===id);
  const warning = (await analytics.getSlaWarnings()).find(r=>r.mshv==='TS-R1');
  assert.deepEqual([row.soKyChuaNop,row.soKyCanSua,row.soKyChoDuyet],[0,0,10]);
  assert.match(row.khuyenNghiHocVu,/Người hướng dẫn cần duyệt/);
  assert.deepEqual([row.diemRuiRo,row.mucDoRuiRo,row.soKyDat,row.soKyChoDuyet,warning.mucDoCanhBao],
    [93,'NguyCoCao',0,10,'BaoDongDo']);
  const checklist = async () => (await readiness.getChecklist(doctoral.maDt,supervisor)).tieuChi.find(c=>c.id==='TienDo');
  assert.equal((await checklist()).dat,false);
  const progress = app.get(require('../dist/tien-do/tien-do.service').TienDoService);
  const [firstReport] = await db.query('SELECT ma_td FROM tien_do WHERE ma_dt=$1 AND ky_bao_cao=1',[doctoral.maDt]);
  await progress.nhanXet(firstReport.ma_td, { diemSo:8, danhGiaKq:'Dat', nhanXetGvhd:'Đạt mục tiêu kỳ 1' },supervisor);
  const updated = (await analytics.getPredictiveRiskAnalysis()).find(r=>r.maHv===id);
  assert.deepEqual([updated.soKyDat,updated.soKyChoDuyet,updated.diemRuiRo,updated.mucDoRuiRo],[1,9,91,'NguyCoCao']);
  assert.equal((await checklist()).dat,false);
  await db.query("UPDATE tien_do SET ky_bao_cao=NULL, danh_gia_kq='Dat' WHERE ma_dt=$1",[doctoral.maDt]);
  assert.equal((await checklist()).dat,false);
  await db.query("UPDATE tien_do SET ky_bao_cao=lan_bao_cao WHERE ma_dt=$1",[doctoral.maDt]);
  assert.equal((await checklist()).dat,true);
  console.log('Academic regression passed: grade policies, final seat, last 0.5 slot, master limit, TSKH, degree lock, 60-month risk 93 then 91, period validation.');
};
