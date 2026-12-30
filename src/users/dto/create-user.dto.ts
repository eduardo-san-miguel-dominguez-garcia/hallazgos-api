import {
  ROLE_ADMINISTRADOR,
  ROLE_GENERAL,
  ROLE_SUPERVISOR,
} from '../../shared/constants/index.js';
import { parseStringArrayQueryByKey } from '../../shared/utils/index.js';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

const VALID_ROLES = [ROLE_ADMINISTRADOR, ROLE_SUPERVISOR, ROLE_GENERAL];

/**
 * Conserva un arreglo vacío explícito (`[]`) para poder revocar todas las
 * zonas o procesos en PATCH /users/:id; solo devuelve `undefined` si el campo
 * se omitió o llegó vacío como texto.
 */
const parseOptionalStringArrayBody = ({
  value,
}: TransformFnParams): string[] | undefined => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  const values = Array.isArray(value) ? value : String(value).split(',');
  return values.map((item) => String(item).trim()).filter(Boolean);
};

export class CreateUserDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(8)
  password: string;

  @IsNotEmpty()
  @IsString()
  @IsIn(VALID_ROLES)
  rule: string;

  @IsNotEmpty()
  @Transform(parseStringArrayQueryByKey('manufacturingPlantNames'))
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  manufacturingPlantNames: string[];

  @IsOptional()
  @Transform(parseOptionalStringArrayBody)
  @IsArray()
  @IsString({ each: true })
  zoneNames: string[];

  @IsOptional()
  @Transform(parseOptionalStringArrayBody)
  @IsArray()
  @IsString({ each: true })
  processNames: string[];

  // Recibe los avisos a toda la planta. Opcional: sin ella, true al crear y
  // sin cambios al editar.
  @IsOptional()
  @IsBoolean()
  plantNotifications?: boolean;
}
