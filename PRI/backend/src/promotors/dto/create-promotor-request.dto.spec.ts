import { CreatePromotorRequestDto } from './create-promotor-request.dto';

describe('CreatePromotorRequestDto', () => {
  it('instantiates the DTO', () => {
    const dto = new CreatePromotorRequestDto();
    dto.promotorId = '00000000-0000-4000-8000-000000000001';
    expect(dto.promotorId).toBeDefined();
  });
});
