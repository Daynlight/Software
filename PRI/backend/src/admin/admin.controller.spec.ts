import { BadRequestException } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminsService } from './admin.service';

describe('AdminController', () => {
  const service = {
    findAll: jest.fn(),
    create: jest.fn(),
    remove: jest.fn(),
    changePassword: jest.fn(),
    setActive: jest.fn(),
  };
  const controller = new AdminController(service as unknown as AdminsService);
  const request = { user: { id: 'admin-1' } };

  beforeEach(() => jest.resetAllMocks());

  it('returns the current admin and lists admins', async () => {
    service.findAll.mockResolvedValue([]);

    expect(
      controller.me({ user: { id: 'admin-1', email: 'a@b.pl', name: 'A' } }),
    ).toEqual({ id: 'admin-1', email: 'a@b.pl', name: 'A' });
    await expect(controller.list()).resolves.toEqual([]);
  });

  it('creates an admin', async () => {
    service.create.mockResolvedValue({ id: 'admin-1' });
    const dto = { email: 'a@b.pl', password: 'Password123!', name: 'A' };

    await expect(controller.create(dto)).resolves.toEqual({ id: 'admin-1' });
    expect(service.create).toHaveBeenCalledWith(
      dto.email,
      dto.password,
      dto.name,
    );
  });

  it('prevents self deletion and delegates other deletion', async () => {
    await expect(controller.remove(request, 'admin-1')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    service.remove.mockResolvedValue(undefined);
    await expect(controller.remove(request, 'admin-2')).resolves.toEqual({
      success: true,
    });
    expect(service.remove).toHaveBeenCalledWith('admin-2');
  });

  it('changes the password', async () => {
    service.changePassword.mockResolvedValue(undefined);

    await expect(
      controller.changePassword(request, {
        currentPassword: 'a',
        newPassword: 'b',
      }),
    ).resolves.toEqual({ success: true });
    expect(service.changePassword).toHaveBeenCalledWith('admin-1', 'a', 'b');
  });

  it('prevents self deactivation and delegates activity changes', async () => {
    await expect(
      controller.setActive(request, 'admin-1', false),
    ).rejects.toBeInstanceOf(BadRequestException);

    service.setActive.mockResolvedValue(undefined);
    await expect(
      controller.setActive(request, 'admin-2', true),
    ).resolves.toEqual({
      success: true,
    });
    expect(service.setActive).toHaveBeenCalledWith('admin-2', true);
  });
});
