import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { AdminEntity } from '../database/tables/admin/admin.entity';

@Injectable()
export class AdminsService {
  constructor(@InjectRepository(AdminEntity) private repo: Repository<AdminEntity>) {}

  private normalize(email: string) {
    return email.trim().toLowerCase();
  }

  async create(email: string, password: string, name?: string) {
    const mail = this.normalize(email);
    const exists = await this.repo.findOne({ where: { email: mail } });
    if (exists)
      throw new ConflictException('Admin with this email already exists');
    const hash = await bcrypt.hash(password, 12);
    const admin = await this.repo.save(
      this.repo.create({ email: mail, name, password: hash }),
    );
    const { password: storedPassword, ...safe } = admin;
    void storedPassword;
    return safe;
  }

  async remove(id: string) {
    const res = await this.repo.delete(id);
    if (!res.affected) throw new NotFoundException('Admin not found');
  }

  async changePassword(id: string, current: string, next: string) {
    const admin = await this.repo
      .createQueryBuilder('a')
      .addSelect('a.password')
      .where('a.id = :id', { id })
      .getOne();

    if (!admin || !(await bcrypt.compare(current, admin.password))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (current === next) {
      throw new BadRequestException('New password must be different');
    }
    await this.repo.update(id, { password: await bcrypt.hash(next, 12) });
  }

  async setActive(id: string, isActive: boolean) {
    await this.repo.update(id, { isActive });
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('a')
      .addSelect('a.password')
      .where('a.email = :email', { email: this.normalize(email) })
      .getOne();
  }

  findAll() {
    return this.repo.find();
  }
}
