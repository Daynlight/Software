import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { Admin } from '../database/admin/admin.entity';

@Injectable()
export class AdminsService {
  constructor(@InjectRepository(Admin) private repo: Repository<Admin>) {}

  async create(email: string, password: string, name?: string) {
    const exists = await this.repo.findOne({ where: { email } });
    if (exists) throw new ConflictException('Admin with this email already exists');
    const hash = await bcrypt.hash(password, 12);
    const admin = await this.repo.save(this.repo.create({ email, name, password: hash }));
    const { password: _omit, ...safe } = admin;
    return safe;
  }

  findById(id: string) {
    return this.repo.findOne({ where: { id } });
  }

  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('a')
      .addSelect('a.password')
      .where('a.email = :email', { email })
      .getOne();
  }

  findAll() {
    return this.repo.find();
  }
}
