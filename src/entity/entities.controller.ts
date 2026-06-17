import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { EntitiesService } from './entities.service';
import { CreateEntityDto } from './dto/create-entity.dto';

@Controller('entities')
export class EntitiesController {
  constructor(private readonly service: EntitiesService) {}

  /** POST /entities — Step 1: Create entity basic info */
  @Post()
  create(@Body() dto: CreateEntityDto) {
    return this.service.create(dto);
  }

  /** GET /entities — list all entities */
  @Get()
  findAll() {
    return this.service.findAll();
  }

  /** GET /entities/:id — fetch a single entity with config & roles */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}