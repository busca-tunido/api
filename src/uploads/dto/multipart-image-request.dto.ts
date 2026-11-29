import { ApiProperty } from '@nestjs/swagger';

export class MultipartImageRequestDto {
  @ApiProperty({
    type: String,
    format: 'binary',
    description: 'Image file (JPEG, PNG, WebP, AVIF, HEIF, GIF; max 8 MB)',
  })
  file!: string;
}
