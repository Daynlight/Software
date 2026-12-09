import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { UserRole } from '../../database/users/users.entity';
import { MasterKeyAuthService } from './auth.service';

const user = {
  id: 'user-1',
  usos_id: 123,
  first_name: 'Jan',
  last_name: 'Kowalski',
  student_number: 'S1',
  email: 'jan@example.com',
  role: UserRole.STUDENT,
};

function setup() {
  const users = {
    findByUsosId: jest.fn(),
    upsertFromUsos: jest.fn(),
  } as any;
  const sessions = { issue: jest.fn(() => 'session-token') } as any;
  const config = { get: jest.fn() } as any;
  return {
    service: new MasterKeyAuthService(users, sessions, config),
    users,
    sessions,
    config,
  };
}

describe('MasterKeyAuthService', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    delete process.env.MASTER_KEY;
    jest.resetAllMocks();
  });

  it('forbids production logins', async () => {
    process.env.NODE_ENV = 'production';
    const { service } = setup();

    await expect(service.loginWithMasterKey(1, 'key')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects missing, empty and wrong keys', async () => {
    process.env.NODE_ENV = 'test';
    const { service, config } = setup();
    config.get.mockReturnValue(undefined);

    await expect(service.loginWithMasterKey(1, 'key')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    process.env.MASTER_KEY = 'configured';
    await expect(
      service.loginWithMasterKey(1, undefined as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.loginWithMasterKey(1, '')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service.loginWithMasterKey(1, 'wrong')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('uses the configured key before the environment', async () => {
    process.env.NODE_ENV = 'test';
    const { service, config, users, sessions } = setup();
    config.get.mockReturnValue('configured');
    users.findByUsosId.mockResolvedValue(user);

    const result = await service.loginWithMasterKey('123', 'configured');

    expect(result.sessionToken).toBe('session-token');
    expect(result.user).toMatchObject({ id: 'user-1', role: UserRole.STUDENT });
    expect(sessions.issue).toHaveBeenCalled();
  });

  it('creates a missing user and rejects invalid USOS IDs', async () => {
    process.env.NODE_ENV = 'test';
    const { service, config, users } = setup();
    config.get.mockReturnValue('key');
    users.findByUsosId.mockResolvedValue(null);
    users.upsertFromUsos.mockResolvedValue(user);

    await service.loginWithMasterKey(123, 'key');
    expect(users.upsertFromUsos).toHaveBeenCalledWith(
      expect.objectContaining({ usosId: 123, role: UserRole.STUDENT }),
    );

    await expect(
      service.loginWithMasterKey('abc', 'key'),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.loginWithMasterKey(0, 'key')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
