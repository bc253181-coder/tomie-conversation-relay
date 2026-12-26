import 'dotenv/config';
import twilio from 'twilio';
import { buildCallTwiml } from '../src/twiml.js';

const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, CALL_TO_NUMBER, PUBLIC_HOST } = process.env;

if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_PHONE_NUMBER || !CALL_TO_NUMBER || !PUBLIC_HOST) {
  console.error('Missing env. Required: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER, CALL_TO_NUMBER, PUBLIC_HOST (in .env)');
  process.exit(1);
}

const cleanHost = PUBLIC_HOST.replace(/^https?:\/\//, '').replace(/\/$/, '');
const twimlUrl = `https://${cleanHost}/twiml`;

const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
const call = await client.calls.create({
  to: CALL_TO_NUMBER,
  from: TWILIO_PHONE_NUMBER,
  url: twimlUrl,
  method: 'POST'
});

console.log(`Outbound call started: ${call.sid} -> ${CALL_TO_NUMBER}`);
console.log(`Twilio will fetch TwiML at ${twimlUrl}; Tomie speaks first immediately after answer.`);
