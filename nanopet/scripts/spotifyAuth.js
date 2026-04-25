import express from 'express';
import axios from 'axios';

const app = express();
const PORT = 8888;

const scope = 'user-read-currently-playing user-read-playback-state';

app.get('/login', (req, res) => {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.SPOTIFY_CLIENT_ID,
    scope,
    redirect_uri: process.env.SPOTIFY_REDIRECT_URI,
  });

  res.redirect(`https://accounts.spotify.com/authorize?${params}`);
});

app.get('/callback', async (req, res) => {
  const code = req.query.code;

  const response = await axios.post('https://accounts.spotify.com/api/token',
    new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: process.env.SPOTIFY_REDIRECT_URI,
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

  console.log('ACCESS TOKEN:', response.data.access_token);
  console.log('REFRESH TOKEN:', response.data.refresh_token);
  res.send('Got tokens! Check your terminal. You can close this tab.');
  process.exit();
});

app.listen(PORT, () => {
  console.log(`Go to http://127.0.0.1:${PORT}/login to authenticate`);
});