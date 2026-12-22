import { BadRequestException } from '@nestjs/common';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { DeTai } from '../de-tai/entities/de-tai.entity';
import { NguoiDung } from '../users/entities/nguoi-dung.entity';
import { TrangThaiDeTai, TrangThaiTaiKhoan, VaiTro } from './enums';

// An invitation to review a proposal grants access to that proposal only.
export function supervisesLearner(topics: Repository<DeTai>, maHv: string, maGv: string) {
  const trangThai = Not(In([TrangThaiDeTai.ChoDuyet, TrangThaiDeTai.TuChoi]));
  return topics.exists({ where: [{ maHv, maGvhd: maGv, trangThai }, { maHv, maGvhd2: maGv, trangThai }] });
}

export async function requireActiveLecturers(manager: EntityManager, ids: string[]) {
  const unique = new Set(ids.map(id => id.toLowerCase()));
  if (!ids.length || unique.size !== ids.length) throw new BadRequestException('Chọn các giảng viên khác nhau.');
  // Keep accounts active until the new assignment has committed.
  const active = await manager.createQueryBuilder(NguoiDung, 'nd')
    .select('nd.maNd')
    .where('nd.maNd IN (:...ids)', { ids })
    .andWhere('nd.vaiTro = :role AND nd.trangThai = :state', {
      role: VaiTro.GiangVien, state: TrangThaiTaiKhoan.Active,
    })
    .orderBy('nd.maNd', 'ASC').setLock('pessimistic_read').getMany();
  if (active.length !== ids.length) {
    throw new BadRequestException('Chỉ có thể phân công giảng viên có tài khoản đang hoạt động.');
  }
}
