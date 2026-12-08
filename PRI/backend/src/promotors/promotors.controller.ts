import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Patch,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsosSessionUser } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { PromotorRequestStatus } from '../database/promotor-request/promotor-request.entity';
import { UpdatePromotorCapacityDto } from './dto/update-promotor-capacity.dto';
import {
  PromotorRequestView,
  PromotorsService,
} from './promotors.service';
import { PromotorCapacity, PromotorSummary } from './promotors.types';

export class CreatePromotorRequestDto {
  @IsUUID()
  promotorId: string;
}

export class AcceptPromotorRequestDto {
  @IsOptional()
  @IsString()
  message?: string;
}

export class RejectPromotorRequestDto {
  @IsOptional()
  @IsString()
  message?: string;
}

@ApiTags('promotors')
@ApiCookieAuth('pri_session')
@UseGuards(SessionGuard)
@Controller('promotors')
export class PromotorsController {
  constructor(private readonly promotorsService: PromotorsService) {}

  @Get()
  @ApiOperation({ summary: 'Pobierz listę promotorów' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiOkResponse({ description: 'Lista promotorów z wolnymi miejscami' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  list(@Query('search') search?: string): Promise<PromotorSummary[]> {
    return this.promotorsService.list(search);
  }

  @Get('me/capacity')
  @ApiOperation({ summary: 'Pobierz limit projektów promotora' })
  @ApiOkResponse({ description: 'Limit i liczba prowadzonych projektów' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  getMyCapacity(@CurrentUser() user: UsosSessionUser): Promise<PromotorCapacity> {
    return this.promotorsService.getCapacity(user.id);
  }

  @Patch('me/capacity')
  @ApiOperation({ summary: 'Zmień limit projektów promotora' })
  @ApiOkResponse({ description: 'Zapisany limit i liczba prowadzonych projektów' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Użytkownik nie jest promotorem' })
  @ApiBadRequestResponse({ description: 'Limit musi być nieujemną liczbą całkowitą' })
  updateMyCapacity(
    @CurrentUser() user: UsosSessionUser,
    @Body() dto: UpdatePromotorCapacityDto,
  ): Promise<PromotorCapacity> {
    return this.promotorsService.updateCapacity(user.id, dto.maxProjects);
  }

  @Get('requests')
  @ApiOperation({ summary: 'Pobierz zgłoszenia przypisane do zalogowanego promotora' })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: PromotorRequestStatus,
  })
  @ApiOkResponse({ description: 'Lista zgłoszeń do promotora' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  listPromotorRequests(
    @CurrentUser() user: UsosSessionUser,
    @Query('status', new ParseEnumPipe(PromotorRequestStatus, { optional: true }))
    status?: PromotorRequestStatus,
  ): Promise<PromotorRequestView[]> {
    return this.promotorsService.listPromotorRequests(user.id, status);
  }

  @Get('groups/:groupId/requests')
  @ApiOperation({ summary: 'Pobierz listę zgłoszeń grupy do promotorów' })
  @ApiOkResponse({ description: 'Lista zgłoszeń grupy' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiNotFoundResponse({ description: 'Grupa nie istnieje' })
  listGroupRequests(
    @Param('groupId', ParseUUIDPipe) groupId: string,
  ): Promise<PromotorRequestView[]> {
    return this.promotorsService.listGroupRequests(groupId);
  }

  @Post('groups/:groupId/requests')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Wyślij zgłoszenie grupy do promotora' })
  @ApiCreatedResponse({ description: 'Zgłoszenie zostało zapisane' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Użytkownik nie jest liderem grupy' })
  @ApiNotFoundResponse({ description: 'Grupa lub promotor nie istnieje' })
  @ApiBadRequestResponse({ description: 'Wskazany użytkownik nie jest promotorem' })
  @ApiConflictResponse({
    description:
      'Grupa ma już aktywne zgłoszenie do promotora lub promotor osiągnął limit projektów',
  })
  createRequest(
    @CurrentUser() user: UsosSessionUser,
    @Param('groupId', ParseUUIDPipe) groupId: string,
    @Body() dto: CreatePromotorRequestDto,
  ): Promise<PromotorRequestView> {
    return this.promotorsService.createRequest(
      groupId,
      dto.promotorId,
      user.id,
    );
  }

  @Post('requests/:requestId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Zaakceptuj zgłoszenie i przypisz promotora do grupy' })
  @ApiOkResponse({ description: 'Promotor został przypisany, a grupa zablokowana' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Użytkownik nie jest przypisanym promotorem' })
  @ApiNotFoundResponse({ description: 'Zgłoszenie nie istnieje' })
  @ApiConflictResponse({
    description:
      'Zgłoszenie nie jest oczekujące lub promotor osiągnął limit projektów',
  })
  acceptRequest(
    @CurrentUser() user: UsosSessionUser,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto?: AcceptPromotorRequestDto,
  ): Promise<PromotorRequestView> {
    return this.promotorsService.acceptRequest(requestId, user.id, dto?.message);
  }

  @Post('requests/:requestId/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Zakończ starsze zgłoszenie oczekujące na potwierdzenie grupy' })
  @ApiOkResponse({ description: 'Promotor został przypisany do grupy' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Użytkownik nie jest liderem grupy' })
  @ApiNotFoundResponse({ description: 'Zgłoszenie nie istnieje' })
  @ApiConflictResponse({ description: 'Zgłoszenie nie ma statusu ACCEPTED_BY_PROMOTOR' })
  confirmRequest(
    @CurrentUser() user: UsosSessionUser,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<PromotorRequestView> {
    return this.promotorsService.confirmRequest(requestId, user.id);
  }

  @Post('requests/:requestId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Odrzuć zgłoszenie przez promotora lub propozycję przez lidera grupy' })
  @ApiOkResponse({ description: 'Zgłoszenie zostało odrzucone' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Brak uprawnień do odrzucenia zgłoszenia' })
  @ApiNotFoundResponse({ description: 'Zgłoszenie nie istnieje' })
  @ApiBadRequestResponse({ description: 'Wiadomość z powodem odrzucenia jest wymagana' })
  @ApiConflictResponse({ description: 'Zgłoszenie nie może zostać odrzucone w obecnym statusie' })
  rejectRequest(
    @CurrentUser() user: UsosSessionUser,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: RejectPromotorRequestDto,
  ): Promise<PromotorRequestView> {
    return this.promotorsService.rejectRequest(requestId, user.id, dto?.message);
  }

  @Post('requests/:requestId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Anuluj i usuń oczekujące zgłoszenie grupy do promotora' })
  @ApiOkResponse({ description: 'Zgłoszenie zostało usunięte' })
  @ApiUnauthorizedResponse({ description: 'Brak sesji' })
  @ApiForbiddenResponse({ description: 'Użytkownik nie jest liderem grupy' })
  @ApiNotFoundResponse({ description: 'Zgłoszenie nie istnieje' })
  @ApiConflictResponse({ description: 'Można anulować wyłącznie oczekujące zgłoszenie' })
  cancelRequest(
    @CurrentUser() user: UsosSessionUser,
    @Param('requestId', ParseUUIDPipe) requestId: string,
  ): Promise<{ cancelled: true; id: string }> {
    return this.promotorsService.cancelRequest(requestId, user.id);
  }
}
