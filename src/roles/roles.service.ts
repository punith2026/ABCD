import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto } from './dto/create-role.dto';
import { PermissionKey } from '@prisma/client';

// All keys as returned by the UI — used to fill missing toggles defensively
const ALL_PERMISSION_KEYS = Object.values(PermissionKey);

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  // POST /entities/:entityId/roles
  async create(entityId: string, dto: CreateRoleDto) {
    // Guard: entity must exist
    const entity = await this.prisma.entity.findUnique({
      where: { id: entityId },
    });
    if (!entity) throw new NotFoundException(`Entity "${entityId}" not found`);

    // Guard: role name unique per entity
    const existing = await this.prisma.role.findUnique({
      where: { entityId_name: { entityId, name: dto.name } },
    });
    if (existing) {
      throw new ConflictException(
        `Role "${dto.name}" already exists for this entity`,
      );
    }

    // Build a permissions map for quick lookup; default missing keys to false
    const permMap = new Map(
      dto.permissions.map((p) => [p.permissionKey, p.isAllowed]),
    );

    return this.prisma.role.create({
      data: {
        entityId,
        name:        dto.name,
        description: dto.description,
        permissions: {
          create: ALL_PERMISSION_KEYS.map((key) => ({
            permissionKey: key,
            isAllowed:     permMap.get(key) ?? false,
          })),
        },
      },
      include: { permissions: true },
    });
  }

  // GET /entities/:entityId/roles
  async findAllForEntity(entityId: string) {
    const entity = await this.prisma.entity.findUnique({
      where: { id: entityId },
    });
    if (!entity) throw new NotFoundException(`Entity "${entityId}" not found`);

    return this.prisma.role.findMany({
      where:   { entityId },
      include: { permissions: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET /entities/:entityId/roles/:roleId
  async findOne(entityId: string, roleId: string) {
    const role = await this.prisma.role.findFirst({
      where:   { id: roleId, entityId },
      include: { permissions: true },
    });
    if (!role) throw new NotFoundException(`Role "${roleId}" not found`);
    return role;
  }

  // PATCH /entities/:entityId/roles/:roleId
  // Update role name, description, and/or any toggle states
  async update(
    entityId: string,
    roleId: string,
    dto: Partial<CreateRoleDto>,
  ) {
    await this.findOne(entityId, roleId); // throws if not found

    return this.prisma.$transaction(async (tx) => {
      // Update role metadata
      const updated = await tx.role.update({
        where: { id: roleId },
        data:  {
          ...(dto.name        && { name: dto.name }),
          ...(dto.description && { description: dto.description }),
        },
      });

      // Upsert each permission that was sent
      if (dto.permissions?.length) {
        await Promise.all(
          dto.permissions.map((p) =>
            tx.rolePermission.upsert({
              where: {
                roleId_permissionKey: {
                  roleId,
                  permissionKey: p.permissionKey,
                },
              },
              create: { roleId, permissionKey: p.permissionKey, isAllowed: p.isAllowed },
              update: { isAllowed: p.isAllowed },
            }),
          ),
        );
      }

      return tx.role.findUnique({
        where:   { id: roleId },
        include: { permissions: true },
      });
    });
  }

  // DELETE /entities/:entityId/roles/:roleId
  async remove(entityId: string, roleId: string) {
    await this.findOne(entityId, roleId); // throws if not found
    return this.prisma.role.delete({ where: { id: roleId } });
  }
}