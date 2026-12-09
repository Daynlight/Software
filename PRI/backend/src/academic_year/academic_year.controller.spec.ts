import {
  AcademicYearController,
  AdminAcademicYearController,
} from './academic_year.controller';
import { AcademicYearService } from './academic_year.service';

describe('academic year controllers', () => {
  const service = {
    create: jest.fn(),
    get: jest.fn(),
    update: jest.fn(),
  };
  const asService = service as unknown as AcademicYearService;

  beforeEach(() => jest.resetAllMocks());

  describe('AcademicYearController (USOS, read only)', () => {
    const controller = new AcademicYearController(asService);

    it('decodes the year when getting', async () => {
      const found = { year: '2026/27' };
      service.get.mockResolvedValue(found);

      await expect(controller.get('2026%2F27')).resolves.toBe(found);
      expect(service.get).toHaveBeenCalledWith('2026/27');
    });

    it('does not expose write methods', () => {
      expect(controller).not.toHaveProperty('create');
      expect(controller).not.toHaveProperty('update');
    });
  });

  describe('AdminAcademicYearController', () => {
    const controller = new AdminAcademicYearController(asService);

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
      expect(service.update).toHaveBeenCalledWith('2026/27', {
        is_active: true,
      });
    });
  });
});
