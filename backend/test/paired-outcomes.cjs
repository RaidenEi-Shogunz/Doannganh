// Twelve labelled synthetic outcomes for checking the measurement, not model training.
// Five late reports. The time rule flags 1,2,6,7,8. HV2 additionally flags 3,4,9.
const assert = require('node:assert/strict');
const cohort = 'K-MAU12';

exports.seedPairedOutcomes = async (db,day,actor) => {
  await db.transaction(async m=>{
    const [advisor] = await m.query('SELECT ma_gv FROM giang_vien ORDER BY ma_gv LIMIT 1');
    for(let i=1;i<=12;i++){
      const [person] = await m.query(`INSERT INTO nguoi_dung(ho_ten,email,mat_khau_hash,vai_tro)
        VALUES ($1,$2,'fixture-no-login','HocVien') RETURNING ma_nd`,['Mẫu đối chiếu '+i,'paired'+i+'@example.test']);
      const baseline = [1,2,6,7,8].includes(i);
      const rule = baseline || [3,4,9].includes(i);
      const period = baseline ? 8 : 2;
      const [hv] = await m.query(`INSERT INTO hoc_vien(ma_hv,mshv,trinh_do,khoa_hoc,ngay_nhap_hoc,ngay_cong_nhan)
        SELECT $1,$2,'TienSi',$3,started,started FROM
          (SELECT ($4::date-7-make_interval(months=>$5::int))::date started) d
        RETURNING ngay_cong_nhan::text AS started`,[person.ma_nd,'PAIRED'+i,cohort,day,6*period]);
      const [topic] = await m.query(`INSERT INTO de_tai(ten_dt,ma_hv,ma_gvhd,ngay_dang_ky)
        VALUES ($1,$2,$3,$4) RETURNING ma_dt`,['Đối chiếu giả lập '+i,person.ma_nd,advisor.ma_gv,hv.started]);
      await m.query(`INSERT INTO doi_chieu_canh_bao
        (ma_dt,ky,quy_tac,ngay_chot,han_bao_cao,ngay_bat_dau,canh_bao,diem,nguoi_chot,canh_bao_thoi_gian,khoa_khi_chot)
        VALUES ($1,$2,'HV2',$3::date-28,$3::date-7,$4,$5,$6,$7,$8,$9)`,
        [topic.ma_dt,period,day,hv.started,rule,rule?48:15,actor,baseline,cohort]);
      await m.query(`INSERT INTO tien_do(ma_dt,lan_bao_cao,ky_bao_cao,ngay_bao_cao,noi_dung)
        VALUES ($1,1,$2,$3::date-$4::int,'Báo cáo kiểm tra phép tính')`,[topic.ma_dt,period,day,i<=5?5:7]);
    }
  });
};
exports.checkPairedOutcomes = s=>{
  assert.deepEqual([s.paired,s.delayed,s.addedHits,s.addedFalse,s.lostHits,s.removedFalse],[12,5,2,1,0,0]);
  assert.deepEqual([s.tp,s.fp,s.fn,s.tn],[4,4,1,3]);
  assert.equal(s.comparison.rule.f1,8/13);
  assert.equal(s.comparison.time.f1,4/10);
  assert.equal(s.comparison.extraPrecision,2/3);
  assert.equal(s.comparison.rule.precision95.total,8);
  assert.equal(s.comparison.rule.recall95.total,5);
  assert.equal(s.comparison.time.precision95.total,5);
  assert.ok(Math.abs(s.comparison.rule.recall95.lower-0.375535)<0.000001);
  assert.ok(Math.abs(s.comparison.time.recall95.upper-0.769276)<0.000001);
  console.log('Paired fixture passed: n=12 late=5, HV2 TP=4 FP=4 FN=1 TN=3, time TP=2 FP=3 FN=3 TN=4. Additional alerts 3, late 2.');
};
