import { HttpStatus } from '@nestjs/common';
import { MasterKeyAuthController } from './auth.controller';
import { MasterKeyAuthService } from './auth.service';

function setup() {
  const auth = { loginWithMasterKey: jest.fn() } as any;
  const config = {
    get: jest.fn((key: string) => {
      if (key === 'frontendUrl') return 'http://frontend';
      if (key === 'cookiesSecure') return true;
      if (key === 'sessionTtlSeconds') return 60;
      return undefined;
    }),
  } as any;
  const response = {
    cookie: jest.fn(),
    redirect: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  } as any;
  const request = { accepts: jest.fn() } as any;
  return {
    controller: new MasterKeyAuthController(auth, config),
    auth,
    response,
    request,
  };
}

describe('MasterKeyAuthController', () => {
  beforeEach(() => jest.resetAllMocks());

  it('sets a cookie and redirects HTML clients', async () => {
    const { controller, auth, response, request } = setup();
    auth.loginWithMasterKey.mockResolvedValue({ sessionToken: 'token' });
    request.accepts.mockReturnValue(true);

    await controller.loginMaster(
      { id: 1, master_key: 'key' },
      request,
      response,
    );

    expect(auth.loginWithMasterKey).toHaveBeenCalledWith(1, 'key');
    expect(response.cookie).toHaveBeenCalledWith(
      'pri_session',
      'token',
      expect.objectContaining({ httpOnly: true, path: '/', maxAge: 60000 }),
    );
    expect(response.redirect).toHaveBeenCalledWith('http://frontend/dashboard');
  });

  it('returns JSON for API clients and supports masterKey', async () => {
    const { controller, auth, response, request } = setup();
    auth.loginWithMasterKey.mockResolvedValue({ sessionToken: 'token' });
    request.accepts.mockReturnValue(false);

    await controller.loginMaster({ masterKey: 'key' }, request, response);

    expect(auth.loginWithMasterKey).toHaveBeenCalledWith('', 'key');
    expect(response.status).toHaveBeenCalledWith(HttpStatus.OK);
    expect(response.json).toHaveBeenCalledWith({
      ok: true,
      redirectTo: 'http://frontend/dashboard',
    });
  });

  it('redirects HTML errors and returns JSON errors', async () => {
    const { controller, auth, response, request } = setup();
    auth.loginWithMasterKey.mockRejectedValue(new Error('Bad key'));

    request.accepts.mockReturnValueOnce(true);
    await controller.loginMaster({ id: 1 }, request, response);
    expect(response.redirect).toHaveBeenCalledWith(
      'http://frontend/login?error=master_auth_failed',
    );

    request.accepts.mockReturnValueOnce(false);
    await controller.loginMaster({}, request, response);
    expect(response.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(response.json).toHaveBeenCalledWith({ message: 'Bad key' });
  });
});
