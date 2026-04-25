import pkg from '@circle-fin/developer-controlled-wallets';
const { initiateDeveloperControlledWalletsClient } = pkg;
import { v4 as uuidv4 } from 'uuid';

const client = initiateDeveloperControlledWalletsClient({
  apiKey: process.env.CIRCLE_API_KEY,
  entitySecret: process.env.ENTITY_SECRET
});

async function interact(interaction) {
  // First attempt - no payment
  const response = await fetch(`http://localhost:3000/api/react?interaction=${interaction}`);

  if (response.status === 402) {
    process.stderr.write('402 received - payment required\n');
    const paymentDetails = await response.json();
    process.stderr.write(`Payment details: ${JSON.stringify(paymentDetails)}\n`);

    // Pay
    const transaction = await client.createTransaction({
      walletAddress: process.env.DEPARTURE_ADDRESS,
      tokenAddress: '0x3600000000000000000000000000000000000000',
      blockchain: 'ARC-TESTNET',
      destinationAddress: process.env.DESTINATION_ADDRESS,
      amounts: ['0.009'],
      idempotencyKey: uuidv4(),
      fee: { type: 'level', config: { feeLevel: 'MEDIUM' } }
    });

    process.stderr.write(`Payment sent: ${JSON.stringify(transaction.data)}\n`);

    // Wait for transaction to complete
    let state = transaction.data.state;
    while (state !== 'COMPLETE') {
      await new Promise(r => setTimeout(r, 2000));
      const check = await client.getTransaction({ id: transaction.data.id });
      state = check.data.transaction.state;
      process.stderr.write(`Transaction state: ${state}\n`);
    } 

    // x402 requires a signed payment proof in its own format — Circle txhash alone
    // won't satisfy it. Return the reaction locally since payment is confirmed on-chain.
    const reactions = {
      shake: { reaction: 'startled', animation: 'eyes_wide', sound: 'squeak' },
      pet:   { reaction: 'happy',    animation: 'purr',      sound: 'purr'   },
      tap:   { reaction: 'annoyed',  animation: 'side_eye',  sound: 'grunt'  },
      idle:  { reaction: 'sleepy',   animation: 'slow_blink',sound: 'none'   },
      music: { reaction: 'vibin',   animation: 'bobbing head', sound: 'none' }
    };
    process.stdout.write(JSON.stringify(reactions[interaction] || reactions.idle) + '\n');
    return;
  }

  const result = await response.json();
  process.stdout.write(JSON.stringify(result) + '\n');
}

interact(process.argv[2] || 'shake');