import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsosSessionUser } from '../auth/auth.types';
import { SessionGuard } from '../auth/session.guard';
import { LocalAuthGuard } from '../admin/auth/guards';
import {
  AdminRequestsService,
  CreateAdminRequestInput,
  ListAdminRequestsQuery,
  ReviewAdminRequestInput,
} from './admin_requests.service';

@ApiTags('admin-requests')
@Controller('admin-requests')
export class AdminRequestsController {
  constructor(private readonly adminRequests: AdminRequestsService) {}

  @Post()
  @UseGuards(SessionGuard)
  @ApiCookieAuth('pri_session')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Wyślij prośbę administracyjną (użytkownik z sesją)' })
  @ApiCreatedResponse({ description: 'Prośba została utworzona' })
  @ApiUnauthorizedResponse({ description: 'Brak aktywnej sesji użytkownika' })
  @ApiForbiddenResponse({ description: 'Brak uprawnień do wysłania prośby' })
  @ApiConflictResponse({ description: 'Istnieje już oczekująca prośba tego typu' })
  create(
    @CurrentUser() user: UsosSessionUser,
    @Body() dto: CreateAdminRequestInput,
  ) {
    return this.adminRequests.create(user, dto);
  }

  @Get('my')
  @UseGuards(SessionGuard)
  @ApiCookieAuth('pri_session')
  @ApiOperation({ summary: 'Pobierz własne prośby (użytkownik z sesją)' })
  @ApiOkResponse({ description: 'Lista próśb zalogowanego użytkownika' })
  @ApiUnauthorizedResponse({ description: 'Brak aktywnej sesji użytkownika' })
  myRequests(@CurrentUser() user: UsosSessionUser) {
    return this.adminRequests.listForUser(user);
  }

  @Get()
  @UseGuards(LocalAuthGuard)
  @ApiOperation({ summary: 'Pobierz listę próśb (admin — LocalAuthGuard)' })
  @ApiOkResponse({ description: 'Lista próśb administracyjnych' })
  @ApiUnauthorizedResponse({ description: 'Niepoprawne dane logowania admina' })
  list(@Query() query: ListAdminRequestsQuery) {
    return this.adminRequests.listAll(query);
  }

  @Post(':requestId/accept')
  @UseGuards(LocalAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Zaakceptuj prośbę (admin — LocalAuthGuard)' })
  @ApiBody({ type: ReviewAdminRequestInput, required: false })
  @ApiOkResponse({ description: 'Prośba zaakceptowana' })
  @ApiUnauthorizedResponse({ description: 'Niepoprawne dane logowania admina' })
  @ApiNotFoundResponse({ description: 'Prośba nie istnieje' })
  @ApiConflictResponse({ description: 'Prośba nie ma statusu pending' })
  accept(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() body?: ReviewAdminRequestInput,
  ) {
    return this.adminRequests.accept(requestId, body);
  }

  @Post(':requestId/reject')
  @UseGuards(LocalAuthGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Odrzuć prośbę (admin — LocalAuthGuard)' })
  @ApiBody({ type: ReviewAdminRequestInput, required: false })
  @ApiOkResponse({ description: 'Prośba odrzucona' })
  @ApiUnauthorizedResponse({ description: 'Niepoprawne dane logowania admina' })
  @ApiNotFoundResponse({ description: 'Prośba nie istnieje' })
  @ApiConflictResponse({ description: 'Prośba nie ma statusu pending' })
  reject(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() body?: ReviewAdminRequestInput,
  ) {
    return this.adminRequests.reject(requestId, body);
  }
}
