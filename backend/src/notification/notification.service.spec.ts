import { NotificationService } from './notification.service';
import { LoaiThongBao } from '../common/enums';

describe('Phát thông báo nội bộ', () => {
  it('chỉ tính những người đã nhận, loại trùng và tiếp tục khi một bản ghi lỗi', async () => {
    const service = new NotificationService({} as never, {} as never);
    const create = jest.spyOn(service,'create').mockResolvedValue({} as never)
      .mockRejectedValueOnce(new Error('Lỗi ghi giả lập'));
    const ids = Array.from({length:21},(_,i)=>String(i));
    const result = await service.broadcast([...ids,ids[0]],{
      tieuDe:'Lịch học', noiDung:'Thông báo mẫu', loaiTb:LoaiThongBao.HeThong,
    });
    expect(create).toHaveBeenCalledTimes(21);
    expect(result).toEqual({sent:20,failed:1});
  });
});
