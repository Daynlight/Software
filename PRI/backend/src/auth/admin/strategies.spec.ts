import { UnauthorizedException } from '@nestjs/common';
import { AdminJwtStrategy } from './jwt.strategy';
import { AdminLocalStrategy } from './local.strategy';

function config() {
  return { getOrThrow: jest.fn(() => 'secret') } as any;
}

describe('admin passport strategies', () => {
  it('validates local credentials', async () => {
    const auth = {
      validateAdmin: jest.fn(),
    } as any;
    const strategy = new AdminLocalStrategy(auth);
    const admin = { id: 'admin-1' };

    auth.validateAdmin.mockResolvedValueOnce(admin);
    await expect(strategy.validate('a@b.pl', 'pass')).resolves.toBe(admin);

    auth.validateAdmin.mockResolvedValueOnce(null);
    await expect(strategy.validate('a@b.pl', 'pass')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('validates active JWT admins', async () => {
    const admins = { findById: jest.fn() } as any;
    const strategy = new AdminJwtStrategy(config(), admins);
    const admin = { id: 'admin-1', isActive: true };

    admins.findById.mockResolvedValueOnce(admin);
    await expect(strategy.validate({ sub: 'admin-1' })).resolves.toBe(admin);

    admins.findById.mockResolvedValueOnce(null);
    await expect(strategy.validate({ sub: 'admin-1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    admins.findById.mockResolvedValueOnce({ ...admin, isActive: false });
    await expect(strategy.validate({ sub: 'admin-1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
