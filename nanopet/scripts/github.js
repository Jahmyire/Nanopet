import axios from 'axios';

const OWNER = 'Jahmyire';
const REPO = 'jahmyire.github.io';
const BRANCH = 'main';

const getHeaders = () => ({
  Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
  Accept: 'application/vnd.github+json'
});

async function getPRStatus() {
  let res;
  try {
    res = await axios.get(
      `https://api.github.com/repos/${OWNER}/${REPO}/pulls?state=open`,
      { headers: getHeaders() }
    );
  } catch (err) {
    console.error('GitHub PR fetch failed:', err.response?.status, err.response?.data?.message);
    return { openCount: 0, prs: [] };
  }
  const data = res.data;
  if (!Array.isArray(data)) {
    console.error('GitHub PR fetch failed:', data.message ?? data);
    return { openCount: 0, prs: [] };
  }
  return {
    openCount: data.length,
    prs: data.map(pr => ({
      number: pr.number,
      title: pr.title,
      author: pr.user.login,
      reviewState: pr.draft ? 'draft' : 'open'
    }))
  };
}

async function getCIStatus() {
  const { data } = await axios.get(
    `https://api.github.com/repos/${OWNER}/${REPO}/commits/${BRANCH}/check-runs`,
    { headers: getHeaders() }
  );
  if (!data.check_runs?.length) return 'none';

  const conclusions = data.check_runs.map(r => r.conclusion);
  if (conclusions.includes('failure')) return 'failure';
  if (conclusions.every(c => c === 'success')) return 'success';
  return 'pending';
}

async function getGitHubState() {
  const [pr, ci] = await Promise.all([getPRStatus(), getCIStatus()]);
  return { pr, ci };
}

export async function mergePR(prNumber) {
  const res = await axios.put(
    `https://api.github.com/repos/${OWNER}/${REPO}/pulls/${prNumber}/merge`,
    { merge_method: 'merge' },
    { headers: getHeaders() }
  );
  return res.status === 200;
}

export { getGitHubState };
