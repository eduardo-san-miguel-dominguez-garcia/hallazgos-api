import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CommentEvidenceDto {
  @IsNotEmpty()
  @IsString()
  @MaxLength(5000)
  comment: string;
}
