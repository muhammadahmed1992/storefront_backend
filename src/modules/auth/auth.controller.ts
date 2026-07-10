import {
  Controller,
  Post,
  Get,
  Body,
  Res,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiHeader,
  ApiCookieAuth,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginResponseDto, AuthUserDto } from './dto/auth-user.dto';
import { GetTenant, GetUser } from '@Decorators/context.decorator';
import { TenantContext, UserContext } from '@Common/interfaces/request-context.interface';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';

const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  maxAge: 24 * 60 * 60 * 1000,
  path: '/',
};

@ApiTags('Auth')
@ApiHeader({
  name: 'x-tenant-domain',
  description:
    'Tenant domain identifier (e.g. "localhost"). Also inferred from Host when omitted.',
  required: false,
  schema: { type: 'string', example: 'localhost' },
})
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register new customer account' })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, description: 'User successfully registered' })
  async register(
    @Body() registerDto: RegisterDto,
    @GetTenant() tenant: TenantContext,
  ) {
    return await this.authService.register(registerDto, tenant.id);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'User login',
    description:
      'Returns JWT + user profile. Token is also set in httpOnly auth_token cookie.',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, type: LoginResponseDto })
  async login(
    @Body() loginDto: LoginDto,
    @GetTenant() tenant: TenantContext | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, user } = await this.authService.login(
      loginDto,
      tenant?.id ?? null,
    );

    response.cookie('auth_token', token, AUTH_COOKIE_OPTIONS);

    return {
      message: 'Authentication successful.',
      token,
      user,
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiCookieAuth('auth_token')
  @ApiOperation({ summary: 'Current authenticated user profile' })
  @ApiResponse({ status: 200, type: AuthUserDto })
  async me(
    @GetUser() user: UserContext,
    @GetTenant() tenant: TenantContext | undefined,
  ) {
    return this.authService.getProfile(user.id, tenant?.id ?? null);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User logout' })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('auth_token', AUTH_COOKIE_OPTIONS);
    return { message: 'Logged out successfully.' };
  }
}
