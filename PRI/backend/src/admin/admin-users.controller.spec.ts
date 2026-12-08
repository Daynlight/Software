import { AdminUsersController } from './admin-users.controller';
import { UserRole } from '../database/users/users.entity';

describe('AdminUsersController', () => {
  const users = {
    searchForAdmin: jest.fn(),
    setPromotor: jest.fn(),
    setPromotorForMany: jest.fn(),
  };
  const controller = new AdminUsersController(users as never);

  beforeEach(() => jest.resetAllMocks());

  it('delegates user search', async () => {
    const query = { search: 'Jan', role: UserRole.STUDENT, page: 1, limit: 20 };
    users.searchForAdmin.mockResolvedValue({ items: [] });

    await controller.search(query);

    expect(users.searchForAdmin).toHaveBeenCalledWith(query);
  });

  it('delegates individual promotor assignment', async () => {
    users.setPromotor.mockResolvedValue({ id: 'user-1' });

    await controller.setPromotor('user-1', { enabled: true });

    expect(users.setPromotor).toHaveBeenCalledWith('user-1', true);
  });

  it('delegates bulk promotor assignment', async () => {
    users.setPromotorForMany.mockResolvedValue([
      { id: 'user-1' },
      { id: 'user-2' },
    ]);

    await expect(
      controller.bulkSetPromotor({
        userIds: [
          '550e8400-e29b-41d4-a716-446655440000',
          '550e8400-e29b-41d4-a716-446655440001',
        ],
        enabled: false,
      }),
    ).resolves.toEqual({
      updated: 2,
      users: [{ id: 'user-1' }, { id: 'user-2' }],
    });
    expect(users.setPromotorForMany).toHaveBeenCalledWith(
      [
        '550e8400-e29b-41d4-a716-446655440000',
        '550e8400-e29b-41d4-a716-446655440001',
      ],
      false,
    );
  });
});
