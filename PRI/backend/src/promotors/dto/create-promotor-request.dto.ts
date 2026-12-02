import { IsUUID } from 'class-validator';

export class CreatePromotorRequestDto {
  @IsUUID()
  promotorId: string;
}
