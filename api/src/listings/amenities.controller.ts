import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ListingsService } from './listings.service';

@ApiTags('amenities')
@Public()
@Controller('amenities')
export class AmenitiesController {
  constructor(private readonly listingsService: ListingsService) {}

  @Get()
  @ApiOperation({ summary: 'Справочник удобств' })
  list() {
    return this.listingsService.listAmenities();
  }
}
