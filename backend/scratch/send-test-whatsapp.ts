import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.join(__dirname, '../.env') });

import { sendWhatsAppMessage } from '../src/utils/whatsapp';

async function run() {
  console.log('Sending message...');
  const result = await sendWhatsAppMessage('9324770587', 'Hello! This is a test reminder message from your Chess CRM. ♟️');
  console.log('Result:', result);
}

run();
