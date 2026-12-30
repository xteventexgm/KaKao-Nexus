import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user.interface';
import { DocumentsService, MAX_DOCUMENT_SIZE_BYTES } from './documents.service';

@ApiTags('Documents & Evidence (SHA-256)')
@ApiBearerAuth()
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_DOCUMENT_SIZE_BYTES } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        siteId: { type: 'string' },
        entityType: { type: 'string' },
        entityId: { type: 'string' },
      },
    },
  })
  @ApiOperation({ summary: 'Subir evidencia (JPEG/PNG/PDF, máx. 5 MB) y almacenar hash SHA-256' })
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { siteId?: string; entityType?: string; entityId?: string },
    @CurrentUser() actor: AuthUser,
    @Req() req: Request & { traceId?: string },
  ) {
    return this.documentsService.upload(file, body, actor, req.ip, req.traceId);
  }

  @Get()
  @ApiOperation({ summary: 'Listar evidencias documentales SHA-256 filtradas por sede y entidad' })
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query('site_id') siteId?: string,
    @Query('entity_type') entityType?: string,
    @Query('entity_id') entityId?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.documentsService.findAll(user, {
      siteId,
      entityType,
      entityId,
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener metadatos y hash SHA-256 del documento' })
  async getMeta(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    return this.documentsService.getMetadata(id, user);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Descargar evidencia verificando permisos de sede' })
  async download(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
  ) {
    const { doc, buffer } = await this.documentsService.getFileContent(id, user);
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${doc.originalName.replace(/"/g, '')}"`);
    res.setHeader('X-Content-SHA256', doc.sha256Hash);
    res.send(buffer);
  }
}
