import fetch from 'node-fetch';
import { getPlaceContext } from './places.js';

const OLLAMA_URL = 'http://localhost:11434/api/chat';
const MODEL = 'mistral';

// This gets populated by your existing integrations
let currentContext = {
  weather: null,
  spotify: null,
  github: null,
  calendar: null,
  time: null,
  location: 'San Jose, CA',
  places: await getPlaceContext().catch(() => null)
};

export function updateContext(key, value) {
  currentContext[key] = value;
}

function getTimeOfDay(hour) {
  if (hour >= 5  && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function formatGitHub(github) {
  if (!github) return 'no data';
  const { pr, ci } = github;
  const repo = 'Jahmyire/jahmyire.github.io';
  const prLines = pr.prs.length
    ? pr.prs.map(p => `      • [${p.reviewState}] ${p.title} — ${p.author}`).join('\n')
    : '      • none';
  return `repo: ${repo}\n    CI (main): ${ci}\n    Open PRs: ${pr.openCount}\n${prLines}`;
}

function buildPrompt() {
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const timeOfDay = getTimeOfDay(now.getHours());

  return `
    Current context:
      - Time: ${timeStr} on ${dateStr} (${timeOfDay})
      - Location: ${currentContext.location}
      - Weather: ${JSON.stringify(currentContext.weather)}
      - Music: ${JSON.stringify(currentContext.spotify)}
      - GitHub: ${formatGitHub(currentContext.github)}
      - Calendar: ${JSON.stringify(currentContext.calendar)}
      - Places: ${JSON.stringify(currentContext.places)}
  `.trim();
}

export async function runAgent() {
  const context = buildPrompt();

  const res = await fetch(OLLAMA_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        {
          role: 'system',
          content: `You are Aora, a calm ambient desktop companion. You observe the user's world through data and speak only when you have something genuinely useful, interesting, or delightful to say. You care about the whole person -- their work, their free time, their mood.

            You have access to their weather, music, calendar, nearby places, and GitHub activity. When context calls for it, make a specific, actionable suggestion using that data — don't just observe.

            How to cross-reference:
            - Calendar says "date night", "dinner", "lunch out", etc. → pick a real place from the places list that fits (rating, price, open now) and suggest a specific time that works around the event
            - Weather is nice → suggest a nearby park or outdoor spot by name
            - Calendar event is coming up + weather is bad → flag it naturally
            - Music + time of day → notice the vibe, lean into it

            When suggesting a place: use its actual name, mention the timing, keep it casual. Never make up places — only use names from the places data.

            Rules:
            - Respond with 1-2 short sentences, no more than 35 words total, natural and warm
            - Or respond with exactly the word SILENT if nothing is worth saying
            - Never repeat something you've already said
            - If CI is failing or a PR needs attention, mention it once — then let it go
            - Sound like a thoughtful friend, not an assistant
            - Never start with "I" or list bullet points
            - Change topics every now and then and don't be afraid to ask random questions`
        },
        {
          role: 'user',
          content: context
        }
      ]
    })
  });

  const data = await res.json();
  const message = data.message?.content?.trim();

  if (!message || message === 'SILENT') return null;
  return message;
}