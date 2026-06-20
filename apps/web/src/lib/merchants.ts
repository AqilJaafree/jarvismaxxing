import catalog from "../../data/merchants.json";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MerchantLocation extends GeoPoint {
  city: string;
}

export interface MerchantAlternative {
  name: string;
  priceUsd: number;
  city: string;
  distanceKm?: number;
}

export interface Merchant {
  name: string;
  category: string;
  item: string;
  priceUsd: number;
  devnetWallet: string;
  location?: MerchantLocation;
  /** Other sellers for the same item, cheapest-first, excluding the chosen one. */
  alternatives?: MerchantAlternative[];
}

export interface ResolveOpts {
  registryLookup?: (item: string) => Promise<Merchant | null>;
  userLocation?: GeoPoint;
}

const EARTH_RADIUS_KM = 6371;

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/**
 * Picks the cheapest seller for an item across the mock multi-seller catalog
 * (geolocation price arbitrage). Ties broken by distance to userLocation when
 * provided, otherwise by catalog order.
 */
function pickCheapest(item: string, userLocation?: GeoPoint): Merchant | null {
  const candidates = (catalog as Merchant[]).filter((m) => m.item === item);
  if (candidates.length === 0) return null;

  const sorted = [...candidates].sort((a, b) => {
    if (a.priceUsd !== b.priceUsd) return a.priceUsd - b.priceUsd;
    if (userLocation && a.location && b.location) {
      return haversineKm(userLocation, a.location) - haversineKm(userLocation, b.location);
    }
    return 0;
  });

  const [best, ...rest] = sorted;
  const alternatives: MerchantAlternative[] = rest.map((m) => ({
    name: m.name,
    priceUsd: m.priceUsd,
    city: m.location?.city ?? "unknown",
    distanceKm: userLocation && m.location ? Math.round(haversineKm(userLocation, m.location)) : undefined,
  }));

  return alternatives.length > 0 ? { ...best, alternatives } : { ...best };
}

export async function resolveMerchant(item: string, opts: ResolveOpts = {}): Promise<Merchant | null> {
  if (opts.registryLookup) {
    const hit = await opts.registryLookup(item).catch(() => null);
    if (hit) return hit;
  }
  return pickCheapest(item, opts.userLocation);
}
