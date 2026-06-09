import { google } from 'googleapis';

const SHEET_TAB = 'Fee Reminder Logs';
const HEADERS = ['ID', 'Student', 'Mobile', 'Program', 'Amount', 'Due Date',
                 'Reminder Type', 'Status', 'WA Message ID', 'Error', 'Sent At'];

let sheetsClient: any = null;

function getSheetsClient() {
  if (sheetsClient) return sheetsClient;

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;

  if (!email || !privateKey || !spreadsheetId) {
    console.warn('[Google Sheets] Missing service account credentials or spreadsheet ID. Sheets sync is disabled.');
    return null;
  }

  try {
    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: email,
        private_key: privateKey.replace(/\\n/g, '\n'),
      },
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    sheetsClient = google.sheets({ version: 'v4', auth });
    return sheetsClient;
  } catch (err: any) {
    console.error('[Google Sheets] Failed to initialize Google sheets client:', err.message);
    return null;
  }
}

export async function appendReminderLogToSheet(log: any): Promise<void> {
  const sheets = getSheetsClient();
  if (!sheets) return;

  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID!;

  try {
    // 1. Ensure tab exists by getting spreadsheet metadata
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const exists = meta.data.sheets?.some((s: any) => s.properties?.title === SHEET_TAB);

    if (!exists) {
      // Create the sheet
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: {
          requests: [
            {
              addSheet: {
                properties: { title: SHEET_TAB }
              }
            }
          ]
        }
      });

      // Write headers
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `${SHEET_TAB}!A1`,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [HEADERS]
        }
      });
    }

    // 2. Append row
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${SHEET_TAB}!A:K`,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [
          [
            log.id || '',
            log.student_name || '',
            log.mobile || '',
            log.program || '',
            log.fee_amount != null ? String(log.fee_amount) : '',
            log.fee_due_date || '',
            log.reminder_type || '',
            log.status || '',
            log.whatsapp_message_id || '',
            log.error_message || '',
            new Date(log.sent_at || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          ]
        ]
      }
    });
  } catch (err: any) {
    console.error('[Google Sheets Sync Error]', err.message);
  }
}
