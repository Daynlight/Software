import { Transform, TransformFnParams } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';

function trim({ value }: TransformFnParams): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export class StudentAdDto {
  @Transform(trim) @IsString() @Length(10, 1000) about: string;
  @Transform(trim) @IsString() @Length(1, 300) skills: string;
  @Transform(trim) @IsString() @MaxLength(300) interests = '';
}

export class AdFilters {
  @IsOptional() @IsString() @Transform(trim) search = '';
  @IsOptional() @IsString() @Transform(trim) skill = '';
}
