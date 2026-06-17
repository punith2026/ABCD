import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { CreateRoleDto } from './dto/create-role.dto';

@Controller('entities/:entityId/roles')
export class RolesController {
  constructor(private readonly service: RolesService) {}

  /** POST /entities/:entityId/roles — create a custom role */
  @Post()
  create(
    @Param('entityId') entityId: string,
    @Body() dto: CreateRoleDto,
  ) {
    return this.service.create(entityId, dto);
  }

  /** GET /entities/:entityId/roles — list roles for an entity */
  @Get()
  findAll(@Param('entityId') entityId: string) {
    return this.service.findAllForEntity(entityId);
  }

  /** GET /entities/:entityId/roles/:roleId */
  @Get(':roleId')
  findOne(
    @Param('entityId') entityId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.findOne(entityId, roleId);
  }

  /** PATCH /entities/:entityId/roles/:roleId — toggle permissions */
  @Patch(':roleId')
  update(
    @Param('entityId') entityId: string,
    @Param('roleId') roleId: string,
    @Body() dto: Partial<CreateRoleDto>,
  ) {
    return this.service.update(entityId, roleId, dto);
  }

  /** DELETE /entities/:entityId/roles/:roleId */
  @Delete(':roleId')
  remove(
    @Param('entityId') entityId: string,
    @Param('roleId') roleId: string,
  ) {
    return this.service.remove(entityId, roleId);
  }
}