import { AcademicYearController } from './academic_year.controller';
import { AcademicYearService } from './academic_year.service';

describe('AcademicYearController', () => {
  const service = {
    create: jest.fn(),
    get: jest.fn(),
    update: jest.fn(),
  };
  const controller = new AcademicYearController(
    service as unknown as AcademicYearService,
  );

  beforeEach(() => jest.resetAllMocks());

  it('delegates create', async () => {
    const body = { year: '2026/27' };
    service.create.mockResolvedValue(body);

    await expect(controller.create(body as never)).resolves.toBe(body);
    expect(service.create).toHaveBeenCalledWith(body);
  });

  it('decodes the year when getting and updating', async () => {
    service.get.mockResolvedValue({});
    service.update.mockResolvedValue({});

    await controller.get('2026%2F27');
    await controller.update('2026%2F27', { is_active: true });

    expect(service.get).toHaveBeenCalledWith('2026/27');
    expect(service.update).toHaveBeenCalledWith('2026/27', { is_active: true });
  });
});
