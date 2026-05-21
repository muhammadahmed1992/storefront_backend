import { Controller, Post, Body, Res, HttpCode, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiHeader,
  ApiCookieAuth,
} from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

@ApiTags('Auth')
@ApiHeader({
  name: 'x-tenant-domain',
  description: 'Tenant domain identifier (e.g. "localhost", "demo.localhost"). Used to resolve which tenant this request belongs to.',
  required: true,
  schema: { type: 'string', example: 'localhost' },
})
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({
    summary: 'Register new user',
    description: 'Creates a new user account in the specified tenant',
  })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({
    status: 201,
    description: 'User successfully registered',
    schema: {
      example: {
        statusCode: 201,
        message: 'Operation completed successfully.',
        data: {
          id: 1,
          email: 'newuser@example.com',
          firstName: 'John',
          lastName: 'Doe',
          createdAt: '2026-05-18T15:30:00.000Z',
        },
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or user already exists',
    schema: {
      example: {
        statusCode: 400,
        message: 'User with this email already exists',
        data: {},
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
  })
  async register(@Body() registerDto: RegisterDto, @GetTenant() tenant: TenantContext) {
    return await this.authService.register(registerDto, tenant.id);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'User login',
    description: 'Authenticates user and returns JWT token in httpOnly cookie',
  })
  @ApiBody({ type: LoginDto })
  @ApiResponse({
    status: 200,
    description: 'Login successful, JWT token set in cookie',
    schema: {
      example: {
        statusCode: 200,
        message: 'Operation completed successfully.',
        data: {
          message: 'Authentication successful.',
        },
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
    headers: {
      'Set-Cookie': {
        description: 'JWT token stored in httpOnly cookie',
        schema: {
          type: 'string',
          example: 'auth_token=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...; HttpOnly; Path=/; Max-Age=86400',
        },
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Invalid credentials',
    schema: {
      example: {
        statusCode: 401,
        message: 'Invalid email or password',
        data: {},
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
  })
  async login(
    @Body() loginDto: LoginDto,
    @GetTenant() tenant: TenantContext,
    @Res({ passthrough: true }) response: Response,
  ) {
    const token = await this.authService.validateAndSignUser(loginDto, tenant.id);

    response.cookie('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000,
      path: '/',
    });

    return { message: 'Authentication successful.' };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'User logout',
    description: 'Clears authentication cookie',
  })
  @ApiCookieAuth('auth_token')
  @ApiResponse({
    status: 200,
    description: 'Logout successful',
    schema: {
      example: {
        statusCode: 200,
        message: 'Operation completed successfully.',
        data: {
          message: 'Logged out successfully.',
        },
        meta: {
          page: null,
          validationObject: null,
        },
      },
    },
  })
  logout(@Res({ passthrough: true }) response: Response) {
    response.clearCookie('auth_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    return { message: 'Logged out successfully.' };
  }
}