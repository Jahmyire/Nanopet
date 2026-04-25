import { app, BrowserWindow, ipcMain } from 'electron'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { createRequire } from 'module'
import { spawn } from 'child_process'
import { readFileSync } from 'fs'
import { getCurrentlyPlaying } from './scripts/spotify.js'
import { getWeather } from './scripts/weather.js'
import { getGitHubState, mergePR } from './scripts/github.js'
import { getTodayEvents} from './scripts/calendar.js'
import { updateContext, runAgent } from './scripts/agent.js';
import { getPlaceContext } from './scripts/places.js';

try {
  const lines = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '.env'), 'utf-8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx === -1) continue;
    process.env[trimmed.slice(0, idx).trim()] ??= trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
  }
} catch { /* no .env file */ }
const require = createRequire(import.meta.url)
try {
  require('electron-reloader')(module);
} catch (_) {}

const __dirname = dirname(fileURLToPath(import.meta.url))

let serverProcess = null;
let mainWindow = null;

function startServer() {
  serverProcess = spawn('node', ['--env-file=.env', 'server.js'], {
    cwd: __dirname,
    stdio: ['inherit', 'inherit', 'inherit', 'ipc']
  });
  serverProcess.on('error', (err) => console.error('Server error:', err));
  serverProcess.on('message', ({ type, code }) => {
    if (type === 'oauth-code') ipcMain.emit('oauth-code', null, code);
  });
}

let lastSpotifyState = null;
let spotifyPending = false;

async function pollSpotify() {
  if (spotifyPending) return;
  spotifyPending = true;
  try {
    const state = await getCurrentlyPlaying();
    const changed =
      state?.isPlaying !== lastSpotifyState?.isPlaying ||
      state?.name !== lastSpotifyState?.name;

    if (changed && mainWindow) {
      mainWindow.webContents.send('spotify-state', state);
    }
    updateContext('spotify', state)
    lastSpotifyState = state;
  } catch (e) {
    console.error('Spotify poll error:', e.message);
  } finally {
    spotifyPending = false;
  }
}

const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 675,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: join(__dirname, 'preload.js'),
      sandbox: false
    }
  })

  mainWindow.loadFile('index.html')
}

async function pollGitHub() {
  try {
    const state = await getGitHubState();
    if (mainWindow) mainWindow.webContents.send('github-state', state);
    updateContext('github', githubState)
  } catch (e) {
    console.error('GitHub poll error:', e.message);
  }
}

ipcMain.handle('merge-pr', async (_, prNumber) => {
  return mergePR(prNumber);
});

ipcMain.handle('interact', async (event, interaction) => {
  const response = await fetch(`http://localhost:3000/api/react?interaction=${interaction}`);
  console.log('[interact] status:', response.status, 'interaction:', interaction);

  if (response.status === 402) {
    const { execFile } = await import('child_process');
    const { promisify } = await import('util');
    const exec = promisify(execFile);
    const { stdout, stderr } = await exec('node', ['--env-file=.env', 'scripts/client.js', interaction]);
    console.log('[interact] client stdout:', stdout);
    console.log('[interact] client stderr:', stderr);
    return JSON.parse(stdout.trim());
  }

  const body = await response.json();
  console.log('[interact] body:', body);
  return body;
});

async function pollWeather() {
  try {
    const { condition, windSpeed, temperature } = await getWeather();
    if (mainWindow) mainWindow.webContents.send('weather-state', { condition, windSpeed, temperature });
    updateContext('weather', condition)
  } catch (e) {
    console.error('Weather poll error:', e.message);
  }
}

async function startCalendarPolling(win) {
  const send = async () => {
    try {
      const events = await getTodayEvents();
      win.webContents.send('calendar-state', events);
      updateContext('calendar', events)
    } catch (err) {
      console.error('Calendar polling error:', err);
    }
  };
  send();
  calendarInterval = setInterval(send, 5 * 60 * 1000); // every 5 minutes
}

async function startAgentLoop(win) {
  const loop = async () => {
    try {
      const message = await runAgent();
      if (message) {
        win.webContents.send('agent-message', message);
      }
    } catch (err) {
      console.error('Agent error:', err);
    }
    // Run every 2 minutes
    setTimeout(loop, 2 * 60 * 1000);
  };
  // First run after 30 seconds to let context populate
  setTimeout(loop, 30 * 1000);
}

async function startPlacesPolling(win) {
  const send = async () => {
    try {
      const places = await getPlaceContext();
      updateContext('places', places);
    } catch (err) {
      console.error('Places error:', err);
    }
  };
  send();
  setInterval(send, 30 * 60 * 1000);
}

let spotifyInterval = null;
let weatherInterval = null;
let githubInterval = null;
let calendarInterval = null;

app.whenReady().then(() => {
  startServer();
  createWindow();
  spotifyInterval = setInterval(pollSpotify, 5000);
  pollWeather();
  weatherInterval = setInterval(pollWeather, 10 * 60 * 1000);
  pollGitHub();
  githubInterval = setInterval(pollGitHub, 3 * 60 * 1000);
  startCalendarPolling(mainWindow);
  startAgentLoop(mainWindow);
  startPlacesPolling(mainWindow);
});

app.on('will-quit', () => {
  clearInterval(spotifyInterval);
  clearInterval(weatherInterval);
  clearInterval(githubInterval);
  clearInterval(calendarInterval);
  if (serverProcess) serverProcess.kill();
});