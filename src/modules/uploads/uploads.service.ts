import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join, resolve, extname, sep } from 'path';
import { randomBytes } from 'crypto';

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
]);

const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
};

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private readonly webRoot: string;
  private readonly uploadsRoot: string;

  constructor() {
    this.webRoot = join(process.cwd(), 'wwwroot');
    this.uploadsRoot = join(this.webRoot, 'uploads');
  }

  getUploadsRoot(): string {
    return this.uploadsRoot;
  }

  sanitizeFolder(folder?: string): string {
    const raw = String(folder ?? 'general')
      .trim()
      .toLowerCase();
    const safe = raw.replace(/[^a-z0-9_-]/g, '');
    return safe || 'general';
  }

  async saveImage(
    file: Express.Multer.File,
    folder?: string,
  ): Promise<{
    relativePath: string;
    fileName: string;
    contentType: string;
    size: number;
  }> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Image file is required.');
    }

    const mime = file.mimetype || 'application/octet-stream';
    if (!ALLOWED_MIME.has(mime)) {
      throw new BadRequestException('Unsupported image format.');
    }

    const safeFolder = this.sanitizeFolder(folder);
    let ext = extname(file.originalname || '');
    if (!ext) ext = MIME_EXT[mime] || '.bin';

    const fileName = `${randomBytes(16).toString('hex')}${ext}`;
    const targetDir = join(this.uploadsRoot, safeFolder);
    await mkdir(targetDir, { recursive: true });

    const physicalPath = join(targetDir, fileName);
    await writeFile(physicalPath, file.buffer);

    const relativePath = `/uploads/${safeFolder}/${fileName}`;
    this.logger.debug(`Saved upload ${relativePath}`);

    return {
      relativePath,
      fileName,
      contentType: mime,
      size: file.size,
    };
  }

  async deleteByRelativePath(relativePath: string): Promise<{
    relativePath: string;
    deleted: boolean;
  }> {
    const normalized = this.normalizeRelativePath(relativePath);
    const physicalPath = this.resolvePhysicalPath(normalized);
    let deleted = false;
    try {
      await unlink(physicalPath);
      deleted = true;
    } catch (err: any) {
      if (err?.code !== 'ENOENT') throw err;
    }
    return { relativePath: normalized, deleted };
  }

  normalizeRelativePath(inputPath: string): string {
    const raw = String(inputPath || '').trim();
    if (!raw) {
      throw new BadRequestException('relativePath is required.');
    }

    let normalized: string;
    try {
      if (/^https?:\/\//i.test(raw)) {
        normalized = new URL(raw).pathname;
      } else {
        normalized = raw.replace(/\\/g, '/');
      }
    } catch {
      normalized = raw.replace(/\\/g, '/');
    }

    if (!normalized.startsWith('/uploads/')) {
      throw new BadRequestException('Only files under /uploads are allowed.');
    }
    return normalized;
  }

  resolvePhysicalPath(normalizedPath: string): string {
    const rel = normalizedPath.replace(/^\//, '');
    const physicalPath = resolve(join(this.webRoot, rel));
    const uploadsRootResolved = resolve(this.uploadsRoot);
    const prefix = uploadsRootResolved.endsWith(sep)
      ? uploadsRootResolved
      : uploadsRootResolved + sep;
    if (!physicalPath.startsWith(prefix)) {
      throw new BadRequestException('Invalid upload path.');
    }
    return physicalPath;
  }
}
