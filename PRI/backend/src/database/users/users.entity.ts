import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { GroupMember } from '../groups_members/groups_members.entity';
import { JoinRequest } from '../join_requests/join-requests.entity';

export enum UserRole {
  STUDENT = 'STUDENT',
  PROMOTOR = 'PROMOTOR',
  OTHER = 'OTHER',
}

export enum StudentType {
  DZIENNY = 'DZIENNY',
  ZAOCZNY = 'ZAOCZNY',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'int', unique: true })
  usos_id: number;

  @Column({ type: 'varchar', length: 100 })
  first_name: string;

  @Column({ type: 'varchar', length: 100 })
  last_name: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  student_number: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'text', nullable: true })
  about: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  skills: string | null;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.OTHER })
  role: UserRole;

  @Column({ type: 'enum', enum: UserRole, nullable: true })
  previous_role: UserRole | null;

  @Column({ type: 'int', default: 0 })
  max_projects: number;

  @Column({
    type: 'enum',
    enum: StudentType,
    enumName: 'users_student_type_enum',
    nullable: true,
  })
  student_type: StudentType | null;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;

  @OneToMany(() => GroupMember, (member) => member.user)
  memberships: GroupMember[];

  @OneToMany(() => JoinRequest, (request) => request.user)
  join_requests: JoinRequest[];
}
