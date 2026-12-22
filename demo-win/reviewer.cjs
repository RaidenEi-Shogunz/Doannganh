// Synthetic reviewer for the loopback demo and isolated E2E fixtures.
const { hash } = require('../backend/node_modules/bcryptjs');

exports.seedReviewer = async db => {
  const email = 'doichieu@example.test';
  if (!(await db.query('SELECT 1 FROM nguoi_dung WHERE email=$1',[email])).length) {
    await db.query(`INSERT INTO nguoi_dung (ho_ten,email,mat_khau_hash,vai_tro)
      VALUES ('Người đối chiếu mẫu',$1,$2,'Admin') ON CONFLICT (email) DO NOTHING`,
      [email,await hash('password123',10)]);
  }
};
