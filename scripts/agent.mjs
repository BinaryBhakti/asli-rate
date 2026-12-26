// Puts the "What if?" agent from lib/agent.js on Sarvam Managed Agents, or updates it, and prints its ID for SARVAM_AGENT_ID.
// node --env-file=.env.local scripts/agent.mjs
import { WHAT_IF, agents } from '../lib/agent.js';

const all = await (await agents('GET', '/v2/agents')).json();
let agent = all.data.find((a) => a.name === WHAT_IF.name);
if (agent) {
  await agents('PUT', `/v1/agents/${agent.id}/instructions`, { data: WHAT_IF.instructions });
  await agents('PATCH', `/v1/agents/${agent.id}/settings`, WHAT_IF.settings);
} else agent = await (await agents('POST', '/v2/agents', WHAT_IF)).json();
// 409 = nothing changed since the last version
await agents('POST', `/v2/agents/${agent.id}/versions`, { note: 'From lib/agent.js' }).catch((e) => { if (e.status !== 409) throw e; });
await agents('POST', `/v2/agents/${agent.id}/deploy`, {});
console.log(`SARVAM_AGENT_ID=${agent.id}`);
