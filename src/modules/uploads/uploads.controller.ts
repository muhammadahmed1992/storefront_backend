import {
  Controller,
  Post,
  Delete,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiTags, ApiOperation, ApiConsumes, ApiHeader, ApiBearerAuth } from '@nestjs/swagger';
import { UploadsService } from './uploads.service';
import { UploadOwnershipService } from '@Common/services/upload-ownership.service';
import { TenantAdminAuth } from '@Common/decorators/tenant-admin-auth.decorator';
import { GetTenant } from '@Decorators/context.decorator';
import { TenantContext } from '@Common/interfaces/request-context.interface';

@ApiTags('Uploads')
@ApiBearerAuth('JWT-auth')
@ApiHeader({
  name: 'X-Tenant-ID',
  description: 'Tenant identifier',
  required: false,
})
@TenantAdminAuth()
@Controller()
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
    private readonly uploadOwnership: UploadOwnershipService,
  ) {}

  @Post('uploads/image')
  @ApiOperation({ summary: 'Upload an image file' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  async uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder?: string,
  ) {
    return this.uploadsService.saveImage(file, folder);
  }

  @Delete('uploads/image')
  @ApiOperation({ summary: 'Delete an uploaded image by relative path' })
  async deleteImage(
    @GetTenant() tenant: TenantContext,
    @Body() body: { relativePath?: string; relative_path?: string },
  ) {
    const path = body.relativePath ?? body.relative_path;
    if (!path) {
      throw new BadRequestException('relativePath is required.');
    }
    const normalized = this.uploadsService.normalizeRelativePath(path);
    await this.uploadOwnership.assertTenantOwnsUpload(tenant.id, normalized);
    return this.uploadsService.deleteByRelativePath(normalized);
  }
}
