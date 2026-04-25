import fetch from 'node-fetch';

const API_KEY = process.env.GOOGLE_PLACES_API_KEY;
const BASE_URL = 'https://maps.googleapis.com/maps/api/place';

// San Jose coordinates
const LOCATION = '37.3382,-121.8863';
const RADIUS = '8000'; // 5 miles in meters

export async function getNearbyPlaces(type = 'restaurant') {
  const params = new URLSearchParams({
    location: LOCATION,
    radius: RADIUS,
    type,
    key: API_KEY,
    opennow: true
  });

  const res = await fetch(`${BASE_URL}/nearbysearch/json?${params}`);
  const data = await res.json();

  if (!data.results) return [];

  return data.results.slice(0, 10).map(place => ({
    name: place.name,
    type: place.types[0],
    rating: place.rating,
    address: place.vicinity,
    openNow: place.opening_hours?.open_now ?? null,
    priceLevel: place.price_level ?? null
  }));
}

export async function getPlaceContext() {
  const [restaurants, parks, attractions] = await Promise.all([
    getNearbyPlaces('restaurant'),
    getNearbyPlaces('park'),
    getNearbyPlaces('tourist_attraction')
  ]);

  return { restaurants, parks, attractions };
}