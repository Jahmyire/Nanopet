import express from 'express';
import { paymentMiddleware, x402ResourceServer } from '@x402/express';
import { ExactEvmScheme } from '@x402/evm/exact/server';
import { HTTPFacilitatorClient } from '@x402/core/server';

const app = express();

const facilitatorClient = new HTTPFacilitatorClient({ 
  url: 'https://x402.org/facilitator' 
});

const server = new x402ResourceServer(facilitatorClient)
  .register('eip155:84532', new ExactEvmScheme());

app.use(paymentMiddleware(
  {
    'GET /api/react': {
      accepts: {
        scheme: 'exact',
        price: '0.009',
        network: 'eip155:84532',
        payTo: process.env.DEPARTURE_ADDRESS,
      },
      description: 'NanoPet Interaction',
    },
  },
  server,
));

app.get('/auth/callback', (req, res) => {
  const { code, error } = req.query;
  if (error || !code) {
    res.send('Authorization failed. You can close this tab.');
    return;
  }
  process.send({ type: 'oauth-code', code });
  res.send('Authorized! You can close this tab.');
});

app.get('/api/react', (req, res) => {
  const { interaction } = req.query;

  const reactions = {
    shake: { reaction: 'startled', animation: 'eyes_wide', sound: 'squeak' },
    pet: { reaction: 'happy', animation: 'purr', sound: 'purr' },
    tap: { reaction: 'annoyed', animation: 'side_eye', sound: 'grunt' },
    idle: { reaction: 'sleepy', animation: 'slow_blink', sound: 'none' }
  };

  res.json(reactions[interaction] || reactions.idle);
});

app.listen(3000, () => console.log('NanoPet server running on port 3000'));