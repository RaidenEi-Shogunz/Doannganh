// Only used by the private Windows demo and disposable integration tests.
const { addCalendarMonths, dateInVietnam } = require('../backend/dist/common/academic-dates');
const bcrypt = require('../backend/node_modules/bcryptjs');

exports.seedCase = async function seedCase(db,{semesters=false}={}) {
  const today = dateInVietnam();
  const recognition = addCalendarMonths(today, -60);
  return db.transaction(async manager => {
    const [exists] = await manager.query("SELECT 1 FROM hoc_vien WHERE mshv='DEMO60'");
    if (exists) return false;
    const create = async (name, email, role) => {
      const [row] = await manager.query(
        'INSERT INTO nguoi_dung(ho_ten,email,mat_khau_hash,vai_tro) VALUES ($1,$2,$3,$4) RETURNING ma_nd',
        [name, email, await bcrypt.hash('password123', 10), role],
      );
      return row.ma_nd;
    };
    const advisor = await create('Giảng viên thực hành', 'gv60@example.test', 'GiangVien');
    const learner = await create('Nghiên cứu sinh thực hành', 'ncs60@example.test', 'HocVien');
    await manager.query("INSERT INTO giang_vien(ma_gv,hoc_vi,chuyen_mon) VALUES ($1,'TSKH','Phân tích dữ liệu')", [advisor]);
    await manager.query(`INSERT INTO hoc_vien(ma_hv,mshv,ma_chuyen_nganh,trinh_do,khoa_hoc,
      ngay_nhap_hoc,ngay_cong_nhan,thang_chuan,thang_toi_da,can_cu_dao_tao,ngay_thong_bao_tuyen_sinh)
      VALUES ($1,'DEMO60',1,'TienSi','K-DEMO', $2,$3,36,72,'Quyết định mô phỏng 01/DEMO',$4)`,
      [learner, addCalendarMonths(recognition, -1), recognition, addCalendarMonths(recognition, -3)]);
    const [topic] = await manager.query(`INSERT INTO de_tai(ten_dt,ma_hv,ma_gvhd,trang_thai,ngay_dang_ky)
      VALUES ('DEMO60 · Phân tích tiến độ nghiên cứu sinh theo kỳ báo cáo',$1,$2,'DangThucHien',$3)
      RETURNING ma_dt`, [learner,advisor,recognition]);
    for (let i=1; i<=10; i++) {
      await manager.query(`INSERT INTO tien_do(ma_dt,lan_bao_cao,ky_bao_cao,ngay_bao_cao,noi_dung)
        VALUES ($1,$2,$2,$3,$4)`, [topic.ma_dt, i, addCalendarMonths(recognition,i*6),
        'Dữ liệu mô phỏng. Báo cáo kết quả nghiên cứu của kỳ ' + i + ', chờ người hướng dẫn đánh giá.']);
    }
    await manager.query(`INSERT INTO bai_bao_khoa_hoc(ma_hv,tieu_de,phan_loai,ngay_cong_bo)
      SELECT $1,'Bài báo mô phỏng chưa xác minh '||i,'Scopus',$2 FROM generate_series(1,2) i`, [learner, today]);
    if (semesters) {
      // Only on creation of the local teaching case. Never rewrite an existing transcript.
      const year=Number(today.slice(0,4))-(Number(today.slice(5,7))<9 ? 1 : 0);
      const term=(number,start)=>'HK'+number+'_'+start+'-'+(start+1);
      for (const [name,credits,period,grade] of [
        ['Phương pháp nghiên cứu định lượng',3,term(2,year-2),7],
        ['Thiết kế thực nghiệm',3,term(1,year-1),8.5],
        ['Phân tích dữ liệu nghiên cứu',3,term(1,year-1),9],
        ['Chuyên đề nghiên cứu chuyên sâu',2,term(1,year),null],
        ['Phân tích chuỗi thời gian',3,term(1,year+1),undefined],
      ]) {
        const [course]=await manager.query(`INSERT INTO mon_hoc(ten_mh,so_tin_chi,ma_cn,loai_hp)
          VALUES ($1,$2,1,'TuChon') RETURNING ma_mh`,[name,credits]);
        if (grade===undefined) {
          await manager.query('INSERT INTO lop_hoc_phan(ma_mh,hoc_ky,tu_ngay,den_ngay,si_so) VALUES ($1,$2,$3,$4,18)',
            [course.ma_mh,period,today,addCalendarMonths(today,1)]);
        } else {
          await manager.query(`INSERT INTO dangky_monhoc(ma_hv,ma_mh,hoc_ky_nam_hoc,diem,trang_thai)
            VALUES ($1,$2,$3,$4,$5)`,[learner,course.ma_mh,period,grade,grade===null?'DaDangKy':'DaHoanThanh']);
        }
      }
    }
    return true;
  });
};
