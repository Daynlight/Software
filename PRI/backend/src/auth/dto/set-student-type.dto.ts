import { IsEnum } from 'class-validator';
import { StudentType } from '../../database/tables/users/users.types';

export class SetStudentTypeDto {
  @IsEnum(StudentType)
  studentType: StudentType;
}
