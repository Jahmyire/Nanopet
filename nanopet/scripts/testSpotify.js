import { getCurrentlyPlaying } from './spotify.js';

const track = await getCurrentlyPlaying();
console.log(track);