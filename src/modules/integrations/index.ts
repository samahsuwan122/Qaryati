import { GeocodingService } from "./geocoding.service";
import { NominatimProvider } from "./nominatim.provider";

export const geocodingService = new GeocodingService(new NominatimProvider());