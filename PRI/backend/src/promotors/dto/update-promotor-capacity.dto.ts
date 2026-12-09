import { IsInt, Max, Min } from 'class-validator';

export class UpdatePromotorCapacityDto {
  @IsInt()
  @Min(0)
  @Max(2147483647)
  maxProjects: number;
}
