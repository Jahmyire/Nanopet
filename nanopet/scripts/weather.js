// OpenWeatherMap — requires OPEN_WEATHER_API_KEY in .env.
// Location defaults to San Jose, CA — override with WEATHER_CITY env var.
//
// OWM condition IDs → condition string:
//   storm   → 2xx (thunderstorm)
//   rain    → 3xx (drizzle), 5xx (rain)
//   snow    → 6xx
//   cloudy  → 7xx (fog/mist/haze), 80x (clouds)
//   clear   → 800

const city = process.env.WEATHER_CITY || 'San Jose,CA,US';

export async function getWeather() {
  const key = process.env.OPEN_WEATHER_API_KEY;
  const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}&units=imperial`;

  const res = await fetch(url);
  const data = await res.json();
  const general = data?.weather?.[0]?.id ?? 800;
  const windSpeed = data?.wind?.speed;
  const temperature = data?.main?.temp;

  let condition;
  if (general >= 200 && general < 300) condition = 'storm';
  else if (general >= 300 && general < 600) condition = 'rain';
  else if (general >= 600 && general < 700) condition = 'snow';
  else if (general >= 700 && general < 800) condition = 'cloudy';
  else if (general === 800)                 condition = 'clear';
  else                                      condition = 'cloudy';

  return { condition, windSpeed, temperature };
}
