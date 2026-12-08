import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsUUID,
} from 'class-validator';

export class SetPromotorDto {
  @IsBoolean()
  enabled: boolean;
}

export class BulkSetPromotorDto extends SetPromotorDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsUUID('4', { each: true })
  userIds: string[];
}
