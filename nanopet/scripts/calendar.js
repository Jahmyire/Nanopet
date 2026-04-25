import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { shell, ipcMain } from 'electron';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CREDENTIALS_PATH = path.join(__dirname, '../credentials.json');
const TOKEN_PATH = path.join(__dirname, '../token.json');
const SCOPES = ['https://www.googleapis.com/auth/calendar.readonly'];

function getAuthClient() {
  const credentials = JSON.parse(fs.readFileSync(CREDENTIALS_PATH));
  const { client_secret, client_id, redirect_uris } = credentials.web || credentials.installed;
  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

export async function authorize() {
  const auth = getAuthClient();
  if (fs.existsSync(TOKEN_PATH)) {
    const token = JSON.parse(fs.readFileSync(TOKEN_PATH));
    auth.setCredentials(token);
    try {
      await auth.getAccessToken();
      return auth;
    } catch {
      fs.unlinkSync(TOKEN_PATH);
    }
  }
  return getNewToken(auth);
}

function getNewToken(auth) {
  const authUrl = auth.generateAuthUrl({ access_type: 'offline', scope: SCOPES });
  console.log('Authorize this app by visiting:', authUrl);

  return new Promise((resolve) => {
    shell.openExternal(authUrl);
    ipcMain.once('oauth-code', async (_, code) => {
      const { tokens } = await auth.getToken(code);
      auth.setCredentials(tokens);
      fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
      resolve(auth);
    });
  });
}

export async function getTodayEvents() {
  const auth = await authorize();
  const calendar = google.calendar({ version: 'v3', auth });

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const res = await calendar.events.list({
    calendarId: 'primary',
    timeMin: startOfDay.toISOString(),
    timeMax: endOfDay.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
    maxResults: 50
  });

  return res.data.items.map(event => ({
    title: event.summary,
    start: event.start.dateTime || event.start.date,
    end: event.end.dateTime || event.end.date
  }));
}