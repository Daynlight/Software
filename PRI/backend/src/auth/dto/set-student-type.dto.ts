import { IsEnum } from 'class-validator';
import { StudentType } from '../../database/users/users.entity';

export class SetStudentTypeDto {
  @IsEnum(StudentType)
  studentType: StudentType;
}
