import { AdminAuthController } from './auth.controller';
import { AdminAuthService } from './auth.service';

describe('AdminAuthController', () => {
  const auth = { login: jest.fn() } as any;
  const controller = new AdminAuthController(auth);

  it('logs in the request admin', () => {
    const user = { id: 'admin-1' };
    auth.login.mockReturnValue({ access_token: 'token' });

    expect(controller.login({ user })).toEqual({ access_token: 'token' });
    expect(auth.login).toHaveBeenCalledWith(user);
  });
});
