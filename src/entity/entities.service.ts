import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEntityDto } from './dto/create-entity.dto';

@Injectable()
export class EntitiesService {
  constructor(private readonly prisma: PrismaService) {}

  // POST /entities
  async create(dto: CreateEntityDto) {
    // Prevent duplicate CIN across all entities
    const existing = await this.prisma.entity.findUnique({
      where: { cinRegistrationNumber: dto.cinRegistrationNumber },
    });
    if (existing) {
      throw new ConflictException(
        `Entity with CIN "${dto.cinRegistrationNumber}" already exists`,
      );
    }

    // Validate parent exists if provided
    if (dto.parentEntityId) {
      const parent = await this.prisma.entity.findUnique({
        where: { id: dto.parentEntityId },
      });
      if (!parent) {
        throw new NotFoundException(
          `Parent entity "${dto.parentEntityId}" not found`,
        );
      }
    }

    return this.prisma.entity.create({
      data: {
        legalEntityName:       dto.legalEntityName,
        cinRegistrationNumber: dto.cinRegistrationNumber,
        industryType:          dto.industryType,
        entityType:            dto.entityType,
        ownershipPercentage:   dto.ownershipPercentage,
        city:                  dto.city,
        state:                 dto.state,
        registeredAddress:     dto.registeredAddress,
        companyLogoUrl:        dto.companyLogoUrl,
        parentEntityId:        dto.parentEntityId,
      },
      include: { parentEntity: true },
    });
  }

  // GET /entities
  async findAll() {
    return this.prisma.entity.findMany({
      include: {
        parentEntity:    { select: { id: true, legalEntityName: true } },
        reportingConfig: true,
        _count:          { select: { roles: true, subsidiaries: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // GET /entities/:id
  async findOne(id: string) {
    const entity = await this.prisma.entity.findUnique({
      where: { id },
      include: {
        parentEntity:    true,
        subsidiaries:    true,
        reportingConfig: true,
        roles: {
          include: { permissions: true },
        },
      },
    });
    if (!entity) throw new NotFoundException(`Entity "${id}" not found`);
    return entity;
  }
}