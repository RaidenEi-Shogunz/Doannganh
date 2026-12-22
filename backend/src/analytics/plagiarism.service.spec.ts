import { BadRequestException } from '@nestjs/common';
import { PlagiarismService } from './plagiarism.service';

describe('Sàng lọc câu với kho tiêu đề đề tài', () => {
  const title = 'Nghiên cứu đối sánh văn bản tiếng Việt trong thư viện số';
  const topics = { find: jest.fn() };
  const service = new PlagiarismService(topics as any);

  beforeEach(() => topics.find.mockResolvedValue([{ tenDt: title }]));

  it('từ chối văn bản trống', async () => {
    await expect(service.scanDocument('  ')).rejects.toThrow(BadRequestException);
  });

  it('đếm câu khớp tiêu đề, trả offset và khuyến nghị rà soát thay vì kết luận đạo văn', async () => {
    const result = await service.scanDocument(title + '. ' + title + '. Câu thứ ba không liên quan.');
    expect(result.matchedSentenceRate).toBe(66.7);
    expect(result.reviewRecommended).toBe(true);
    expect(result.comparedTitleCount).toBe(1);
    expect(result.comparedTopicCount).toBe(1);
    expect(result.matchedSentencesCount).toBe(2);
    expect(result.matchedSnippets[1].startIndex).toBe(title.length + 2);
    expect(result.titleMatches).toEqual([{ title, matchedSentenceCount: 2, matchedSentenceRate: 66.7 }]);
    expect(result.scopeNote).toContain('không kết luận đạo văn');
  });

  it('không tạo nguồn mẫu khi kho trống', async () => {
    topics.find.mockResolvedValue([]);
    const result = await service.scanDocument(title);
    expect(result.comparedTitleCount).toBe(0);
    expect(result.comparedTopicCount).toBe(0);
    expect(result.reviewRecommended).toBe(false);
    expect(result.titleMatches).toEqual([]);
  });

  it('chỉ gọi Crossref khi được chọn và không tính độ khớp tiêu đề vào tỷ lệ nội bộ', async () => {
    const lookup = jest.spyOn(service, 'verifyCrossRef').mockResolvedValue([{ doi: '10.000/test', title, score: 100 }]);
    const different = 'Văn bản nói về một tình huống hoàn toàn khác.';
    await service.scanDocument(different, title);
    expect(lookup).not.toHaveBeenCalled();
    const result = await service.scanDocument(different, title, true);
    expect(lookup).toHaveBeenCalledWith([title]);
    expect(result.matchedSentenceRate).toBe(0);
    expect(result.crossRefVerification?.matchesFound).toBe(1);
    lookup.mockRestore();
  });
});
