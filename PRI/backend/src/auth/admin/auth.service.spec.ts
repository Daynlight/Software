import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AdminAuthService } from './auth.service';

jest.mock('bcrypt', () => ({ compare: jest.fn() }));
const compareMock = bcrypt.compare as jest.MockedFunction<
  typeof bcrypt.compare
>;

const admin = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Admin',
  password: 'hash',
  isActive: true,
};

function setup() {
  const admins = { findByEmailWithPassword: jest.fn() } as any;
  const jwt = { sign: jest.fn(() => 'token') } as any;
  return { service: new AdminAuthService(admins, jwt), admins, jwt };
}

describe('AdminAuthService', () => {
  beforeEach(() => jest.resetAllMocks());

  it('validates active admins with a correct password', async () => {
    const { service, admins } = setup();
    admins.findByEmailWithPassword.mockResolvedValue(admin);
    compareMock.mockResolvedValue(true);

    const result = await service.validateAdmin('admin@example.com', 'password');

    expect(result).toEqual({
      id: 'admin-1',
      email: 'admin@example.com',
      name: 'Admin',
      isActive: true,
    });
  });

  it('returns null for missing, inactive and wrong-password admins', async () => {
    const { service, admins } = setup();
    admins.findByEmailWithPassword.mockResolvedValueOnce(null);
    compareMock.mockResolvedValue(true);
    await expect(service.validateAdmin('a', 'b')).resolves.toBeNull();

    admins.findByEmailWithPassword.mockResolvedValueOnce({
      ...admin,
      isActive: false,
    });
    await expect(service.validateAdmin('a', 'b')).resolves.toBeNull();

    admins.findByEmailWithPassword.mockResolvedValueOnce(admin);
    compareMock.mockResolvedValue(false);
    await expect(service.validateAdmin('a', 'b')).resolves.toBeNull();
  });

  it('returns an access token and public admin data', () => {
    const { service, jwt } = setup();

    const result = service.login(admin as never);

    expect(jwt.sign).toHaveBeenCalledWith({
      sub: 'admin-1',
      email: 'admin@example.com',
    });
    expect(result).toEqual({
      access_token: 'token',
      admin: { id: 'admin-1', email: 'admin@example.com', name: 'Admin' },
    });
  });
});
