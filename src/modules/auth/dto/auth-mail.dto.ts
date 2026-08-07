import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length } from 'class-validator';

export class VerifyEmailDto {
  @ApiProperty({ example: 'customer@example.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}

export class ResendVerificationDto {
  @ApiProperty({ example: 'customer@example.com' })
  @IsEmail()
  email!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'customer@example.com' })
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'One-time reset token from email link' })
  @IsString()
  @Length(32, 128)
  token!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @Length(8, 128)
  newPassword!: string;
}
