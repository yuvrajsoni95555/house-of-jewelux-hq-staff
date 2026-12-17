/* The live site is served by GitHub Pages from this branch. Reading is public; writing needs GITHUB_PUBLISH_TOKEN
   (fine-grained, this repository only, Contents: read and write). */
const repo = () => process.env.PUBLISH_REPO || 'yuvrajsoni95555/rivane-storefront';
const branch = () => process.env.PUBLISH_BRANCH || 'main';
export const canWrite = () => Boolean(process.env.GITHUB_PUBLISH_TOKEN);

async function api(path, body, method = body ? 'POST' : 'GET') {
  const token = process.env.GITHUB_PUBLISH_TOKEN;
  const response = await fetch(`https://api.github.com/repos/${repo()}/${path}`, {
    method, cache: 'no-store', signal: AbortSignal.timeout(20000), body: body && JSON.stringify(body),
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'rivane-hq', ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (!response.ok) throw Object.assign(new Error(`GitHub answered ${response.status}`), { github: response.status });
  return response.json();
}

export async function readSite() {
  const head = (await api(`git/ref/heads/${branch()}`)).object.sha;
  const { tree, truncated } = await api(`git/trees/${head}?recursive=1`);
  if (truncated) throw new Error('Repository listing is incomplete');
  const file = tree.find(f => f.path === 'data/content.json');
  const blob = await api(`git/blobs/${file.sha}`);
  return { head, files: new Set(tree.map(f => f.path)), content: JSON.parse(Buffer.from(blob.content, 'base64').toString('utf8')) };
}

/* One commit on top of `head`. If the branch moved meanwhile GitHub refuses, so nobody's work is overwritten. */
export async function writeSite(head, files, message) {
  const base = (await api(`git/commits/${head}`)).tree.sha;
  const tree = await api('git/trees', { base_tree: base, tree: Object.entries(files).map(([path, content]) => ({ path, mode: '100644', type: 'blob', content })) });
  const commit = await api('git/commits', { message, tree: tree.sha, parents: [head] });
  await api(`git/refs/heads/${branch()}`, { sha: commit.sha, force: false }, 'PATCH');
  return commit.sha;
}
