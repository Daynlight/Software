import {
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { UsosSessionUser } from './auth.types';
import { StudentType, UserRole } from '../../database/users/users.entity';

const dbUser = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  usos_id: 123,
  first_name: 'Jan',
  last_name: 'Kowalski',
  student_number: '123456',
  email: 'jan.kowalski@example.edu.pl',
  role: UserRole.STUDENT,
  student_type: null,
};

const usosUser: UsosSessionUser = {
  id: '123',
  usos_id: 123,
  firstName: 'Jan',
  lastName: 'Kowalski',
  studentNumber: '123456',
  email: 'jan.kowalski@example.edu.pl',
  photoUrl: 'https://example.com/photo.jpg',
  role: UserRole.STUDENT,
  studentType: null,
};

const sessionUser: UsosSessionUser = {
  ...usosUser,
  id: dbUser.id,
  usos_id: dbUser.usos_id,
};

const handshake = { token: 'request-token', secret: 'request-secret' };

function createService() {
  const usos = {
    requestToken: jest.fn().mockResolvedValue(handshake),
    exchangeToken: jest.fn().mockResolvedValue({
      token: 'access-token',
      secret: 'access-secret',
    }),
    fetchUser: jest.fn().mockResolvedValue(usosUser),
  };
  const handshakeCookies = {
    seal: jest.fn().mockReturnValue('sealed-handshake'),
    open: jest.fn().mockReturnValue(handshake),
  };
  const sessions = { issue: jest.fn().mockResolvedValue('session-token') };
  const users = {
    upsertFromUsos: jest.fn().mockResolvedValue(dbUser),
    findById: jest.fn().mockResolvedValue(dbUser),
    setStudentTypeIfUnset: jest.fn(),
  };
  const config = {
    get: jest.fn().mockReturnValue('https://usosapps.amu.edu.pl'),
  } as unknown as ConfigService;

  return {
    service: new AuthService(
      usos as never,
      handshakeCookies as never,
      sessions as never,
      users as never,
      config,
    ),
    usos,
    handshakeCookies,
    sessions,
    users,
  };
}

describe('AuthService', () => {
  describe('begin', () => {
    it('returns the authorization URL and a sealed handshake', async () => {
      const { service, usos, handshakeCookies } = createService();

      await expect(service.begin()).resolves.toEqual({
        authorizationUrl:
          'https://usosapps.amu.edu.pl/services/oauth/authorize?oauth_token=request-token',
        handshake: 'sealed-handshake',
      });

      expect(usos.requestToken).toHaveBeenCalledTimes(1);
      expect(handshakeCookies.seal).toHaveBeenCalledWith(handshake);
    });

    it('encodes the request token in the authorization URL', async () => {
      const { service, usos } = createService();
      usos.requestToken.mockResolvedValue({
        token: 'a b&c',
        secret: 'request-secret',
      });

      const result = await service.begin();

      expect(result.authorizationUrl).toContain('oauth_token=a%20b%26c');
    });
  });

  describe('complete', () => {
    it('exchanges the verifier, persists the user, and issues a session', async () => {
      const { service, usos, handshakeCookies, sessions, users } =
        createService();

      await expect(
        service.complete('sealed-handshake', 'verifier'),
      ).resolves.toEqual({
        user: sessionUser,
        sessionToken: 'session-token',
      });

      expect(handshakeCookies.open).toHaveBeenCalledWith('sealed-handshake');
      expect(usos.exchangeToken).toHaveBeenCalledWith(handshake, 'verifier');
      expect(usos.fetchUser).toHaveBeenCalledWith({
        token: 'access-token',
        secret: 'access-secret',
      });
      expect(users.upsertFromUsos).toHaveBeenCalledWith({
        usosId: 123,
        firstName: 'Jan',
        lastName: 'Kowalski',
        studentNumber: '123456',
        email: 'jan.kowalski@example.edu.pl',
        role: UserRole.STUDENT,
      });
      expect(sessions.issue).toHaveBeenCalledWith(sessionUser);
    });

    it('rejects an invalid USOS user id', async () => {
      const { service, usos, users } = createService();
      usos.fetchUser.mockResolvedValue({
        ...usosUser,
        id: '0',
      });

      await expect(
        service.complete('sealed-handshake', 'verifier'),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(users.upsertFromUsos).not.toHaveBeenCalled();
    });

    it('rejects a missing verifier', async () => {
      const { service, handshakeCookies } = createService();

      await expect(
        service.complete('sealed-handshake', undefined),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(handshakeCookies.open).not.toHaveBeenCalled();
    });

    it('rejects an empty verifier', async () => {
      const { service } = createService();

      await expect(
        service.complete('sealed-handshake', ''),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('rejects an invalid handshake', async () => {
      const { service, handshakeCookies, usos } = createService();
      handshakeCookies.open.mockReturnValue(null);

      await expect(
        service.complete('invalid', 'verifier'),
      ).rejects.toBeInstanceOf(UnauthorizedException);

      expect(usos.exchangeToken).not.toHaveBeenCalled();
    });

    it('propagates a rejected token exchange', async () => {
      const { service, usos } = createService();
      usos.exchangeToken.mockRejectedValue(new UnauthorizedException());

      await expect(
        service.complete('sealed-handshake', 'verifier'),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    describe('current user and student type', () => {
      it('returns the saved student type with current profile data', async () => {
        const { service, users } = createService();
        users.findById.mockResolvedValue({
          ...dbUser,
          student_type: StudentType.ZAOCZNY,
        });

        await expect(service.getCurrentUser(sessionUser)).resolves.toEqual({
          ...sessionUser,
          studentType: StudentType.ZAOCZNY,
        });
      });

      it('rejects missing users for current profile and student type', async () => {
        const { service, users } = createService();
        users.findById.mockResolvedValue(null);

        await expect(
          service.getCurrentUser(sessionUser),
        ).rejects.toBeInstanceOf(UnauthorizedException);
        await expect(
          service.selectStudentType(dbUser.id, StudentType.DZIENNY),
        ).rejects.toBeInstanceOf(UnauthorizedException);
      });

      it('returns a null student type when none was selected', async () => {
        const { service, users } = createService();
        users.findById.mockResolvedValue({ ...dbUser, student_type: null });

        await expect(
          service.getCurrentUser(sessionUser),
        ).resolves.toMatchObject({
          studentType: null,
        });
      });

      it('saves the student type only once', async () => {
        const { service, users } = createService();
        users.setStudentTypeIfUnset.mockResolvedValue(true);

        await expect(
          service.selectStudentType(dbUser.id, StudentType.DZIENNY),
        ).resolves.toBe(StudentType.DZIENNY);
        expect(users.setStudentTypeIfUnset).toHaveBeenCalledWith(
          dbUser.id,
          StudentType.DZIENNY,
        );
      });

      it('does not allow changing an already selected student type', async () => {
        const { service, users } = createService();
        users.findById.mockResolvedValue({
          ...dbUser,
          student_type: StudentType.DZIENNY,
        });

        await expect(
          service.selectStudentType(dbUser.id, StudentType.ZAOCZNY),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(users.setStudentTypeIfUnset).not.toHaveBeenCalled();
      });

      it('does not allow non-students to choose a study mode', async () => {
        const { service, users } = createService();
        users.findById.mockResolvedValue({
          ...dbUser,
          role: UserRole.PROMOTOR,
        });

        await expect(
          service.selectStudentType(dbUser.id, StudentType.DZIENNY),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(users.setStudentTypeIfUnset).not.toHaveBeenCalled();
      });

      it('rejects a concurrent second choice', async () => {
        const { service, users } = createService();
        users.setStudentTypeIfUnset.mockResolvedValue(false);

        await expect(
          service.selectStudentType(dbUser.id, StudentType.DZIENNY),
        ).rejects.toBeInstanceOf(ConflictException);
      });
    });
  });
});
