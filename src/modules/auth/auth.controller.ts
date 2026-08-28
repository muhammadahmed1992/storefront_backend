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
import { AuthTokensService } from './auth-tokens.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  ForgotPasswordDto,
  ResendVerificationDto,
  ResetPasswordDto,
  VerifyEmailDto,
} from './dto/auth-mail.dto';
import { LoginResponseDto, AuthUserDto } from './dto/auth-user.dto';
import { GetTenant, GetUser } from '@Decorators/context.decorator';
import { TenantContext, UserContext } from '@Common/interfaces/request-context.interface';
import { JwtAuthGuard } from '@Common/guards/jwt-auth.guard';
import { ConfigService } from '@nestjs/config';
import { resolveJwtCookieMaxAgeMs } from '@Config/jwt.config';

const AUTH_COOKIE_BASE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax' as const,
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
  constructor(
    private readonly authService: AuthService,
    private readonly authTokensService: AuthTokensService,
    private readonly configService: ConfigService,
  ) {}

  private authCookieOptions() {
    return {
      ...AUTH_COOKIE_BASE_OPTIONS,
      secure: this.configService.get<string>('NODE_ENV') === 'production',
      maxAge: resolveJwtCookieMaxAgeMs(this.configService),
    };
  }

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

    response.cookie('auth_token', token, this.authCookieOptions());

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
  async me(@GetUser() user: UserContext) {
    return this.authService.getProfile(user.id);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'User logout' })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('auth_token', this.authCookieOptions());
    return { message: 'Logged out successfully.' };
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email with OTP code' })
  @ApiBody({ type: VerifyEmailDto })
  async verifyEmail(
    @Body() dto: VerifyEmailDto,
    @GetTenant() tenant: TenantContext,
  ) {
    await this.authTokensService.verifyEmailOtp(tenant.id, dto.email, dto.otp);
    return { message: 'Email verified successfully.' };
  }

  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resend email verification OTP' })
  @ApiBody({ type: ResendVerificationDto })
  async resendVerification(
    @Body() dto: ResendVerificationDto,
    @GetTenant() tenant: TenantContext,
  ) {
    await this.authTokensService.resendEmailVerificationOtp(tenant.id, dto.email);
    return { message: 'If an account exists, a verification email has been sent.' };
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset email' })
  @ApiBody({ type: ForgotPasswordDto })
  async forgotPassword(
    @Body() dto: ForgotPasswordDto,
    @GetTenant() tenant: TenantContext,
  ) {
    await this.authTokensService.requestPasswordReset(tenant.id, dto.email);
    return { message: 'If an account exists, a reset link has been sent.' };
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset password using one-time token' })
  @ApiBody({ type: ResetPasswordDto })
  async resetPassword(
    @Body() dto: ResetPasswordDto,
    @GetTenant() tenant: TenantContext,
  ) {
    await this.authTokensService.resetPassword(
      tenant.id,
      dto.token,
      dto.newPassword,
    );
    return { message: 'Password reset successfully.' };
  }
}
