import axios from 'axios';

async function refreshAccessToken() {
  const response = await axios.post('https://accounts.spotify.com/api/token',
    new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: process.env.SPOTIFY_REFRESH_TOKEN,
    }),
    {
      headers: {
        'Authorization': 'Basic ' + Buffer.from(
          `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
        ).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    }
  );

  return response.data.access_token;
}

export async function getCurrentlyPlaying() {
  try {
    const response = await axios.get('https://api.spotify.com/v1/me/player/currently-playing', {
      headers: {
        'Authorization': `Bearer ${process.env.SPOTIFY_ACCESS_TOKEN}`
      }
    });

    if (response.status === 204 || !response.data) {
      return null;
    }

    const track = response.data.item;
    const isPlaying = response.data.is_playing;

    return {
      isPlaying,
      name: track.name,
      artist: track.artists[0].name,
      artistId: track.artists[0].id
    };

  } catch (error) {
    if (error.response?.status === 401) {
      process.env.SPOTIFY_ACCESS_TOKEN = await refreshAccessToken();
      return getCurrentlyPlaying();
    }
    console.error('Spotify error:', error.response?.status, error.response?.data || error.message);
    return null;
  }
}