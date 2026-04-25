import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('nanopet', {
  interact: (interaction) => ipcRenderer.invoke('interact', interaction),
  onSpotifyState: (callback) => ipcRenderer.on('spotify-state', (_, state) => callback(state)),
  onWeatherState: (callback) => ipcRenderer.on('weather-state', (_, condition) => callback(condition)),
  onGitHubState: (cb) => ipcRenderer.on('github-state', (_, data) => cb(data)),
  onCalendarState: (cb) => ipcRenderer.on('calendar-state', (_, data) => cb(data)),
  onAgentMessage: (cb) => ipcRenderer.on('agent-message', (_, msg) => cb(msg)),
  mergePR: (prNumber) => ipcRenderer.invoke('merge-pr', prNumber)
})