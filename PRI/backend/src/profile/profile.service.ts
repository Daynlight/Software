import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../database/users/users.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';

export interface ProfileView {
  about: string;
  skills: string;
}

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async get(userId: string): Promise<ProfileView> {
    return this.toView(await this.findUser(userId));
  }

  async update(userId: string, dto: UpdateProfileDto): Promise<ProfileView> {
    const user = await this.findUser(userId);

    if (dto.about !== undefined) {
      user.about = dto.about.trim() || null;
    }

    if (dto.skills !== undefined) {
      user.skills = dto.skills.trim() || null;
    }

    return this.toView(await this.users.save(user));
  }

  private async findUser(id: string): Promise<User> {
    const user = await this.users.findOne({ where: { id } });

    if (!user) {
      throw new NotFoundException('Użytkownik nie istnieje');
    }

    return user;
  }

  private toView(user: User): ProfileView {
    return { about: user.about ?? '', skills: user.skills ?? '' };
  }
}
