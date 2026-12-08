import { NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UsosSessionUser } from '../auth/usos/auth.types';
import { User } from '../database/users/users.entity';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';

describe('Profile', () => {
  const repo = { findOne: jest.fn(), save: jest.fn() };
  const service = new ProfileService(repo as unknown as Repository<User>);
  const controller = new ProfileController(service);
  const session = { id: 'user-1' } as UsosSessionUser;

  beforeEach(() => {
    repo.findOne
      .mockReset()
      .mockResolvedValue({ id: 'user-1', about: null, skills: null });
    repo.save.mockReset().mockImplementation(async (user) => user);
  });

  it('returns empty strings for a profile that was never filled in', async () => {
    await expect(controller.get(session)).resolves.toEqual({
      about: '',
      skills: '',
    });
    expect(repo.findOne).toHaveBeenCalledWith({ where: { id: 'user-1' } });
  });

  it('saves trimmed values', async () => {
    await expect(
      controller.update(session, { about: '  Lubię gry  ', skills: ' React ' }),
    ).resolves.toEqual({ about: 'Lubię gry', skills: 'React' });
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ about: 'Lubię gry', skills: 'React' }),
    );
  });

  it('changes only the fields that were sent and clears blank ones', async () => {
    repo.findOne.mockResolvedValue({
      id: 'user-1',
      about: 'Stary opis',
      skills: 'SQL',
    });

    await expect(
      controller.update(session, { skills: '   ' }),
    ).resolves.toEqual({
      about: 'Stary opis',
      skills: '',
    });
    expect(repo.save).toHaveBeenCalledWith(
      expect.objectContaining({ skills: null }),
    );
  });

  it('clears a blank about field', async () => {
    await expect(controller.update(session, { about: '   ' })).resolves.toEqual(
      {
        about: '',
        skills: '',
      },
    );
  });

  it('fails for a user that does not exist', async () => {
    repo.findOne.mockResolvedValue(null);

    await expect(service.get('missing')).rejects.toThrow(NotFoundException);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
