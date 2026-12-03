import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('academic_years')
@Check('"min_users_in_group" >= 1')
@Check('"max_users_in_group" >= "min_users_in_group"')
export class AcademicYear {
  @PrimaryColumn({ type: 'varchar', length: 20 })
  year: string;

  @Column({ type: 'int' })
  min_users_in_group: number;

  @Column({ type: 'int' })
  max_users_in_group: number;

  @Column({ type: 'timestamptz' })
  group_creation_starts_at: Date;

  @Column({ type: 'timestamptz' })
  project_starts_at: Date;

  @Column({ type: 'timestamptz' })
  defense_registration_starts_at: Date;

  @Column({ type: 'timestamptz' })
  defense_starts_at: Date;

  @Column({ type: 'timestamptz', nullable: true })
  ends_at: Date | null;

  @Column({ type: 'boolean', default: false })
  is_active: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date;
}
