export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

export interface GeocodingProvider {
  geocode(query: string): Promise<GeocodeResult | null>;
}