import { getRecommendations } from '../shared/scopes';
import { RESOURCE_TYPES, PROBE_ENDPOINTS } from '../shared/constants';
import { RESOURCE_DICTIONARY } from '../shared/resource-dictionary';
import { countResources } from '../main/api/resource-counter';
import { getClient } from '../main/api/auth';

jest.mock('../main/api/auth', () => ({ getClient: jest.fn() }));

// Scopes: developer.okta.com/docs/guides/terraform-o4aa-resources
// Roles: "Manage Okta for AI Agents admin roles" (help.okta.com)
const RESOURCE_SERVER_FAMILIES = ['mcpServers', 'apiServers', 'clientAuthSettings', 'virtualMcpServers'];

describe('aiAgents category', () => {
  it('is countable and probed against the AI Agents V2 API', () => {
    const def = RESOURCE_TYPES.find(r => r.type === 'aiAgents')!;
    expect(def.countEndpoint).toBe('/workload-principals/api/v2/ai-agents');
    expect(PROBE_ENDPOINTS.some(p => p.label === def.probeLabel && p.endpoint.startsWith(def.countEndpoint))).toBe(true);
  });

  it('owns every Okta for AI Agents resource', () => {
    const names = RESOURCE_DICTIONARY.filter(e => e.parentType === 'aiAgents').map(e => e.terraformResource);
    expect(names).toEqual(expect.arrayContaining(['okta_ai_agent', 'okta_mcp_server', 'okta_agent_gateway', 'okta_connection', 'okta_delegation_link', 'okta_ai_agents_credentials_secret']));
    expect(names.length).toBe(17);
  });
});

describe('aiAgents scope recommendations', () => {
  it('import: read scopes for every family, AI Agent Admin', () => {
    const r = getRecommendations(['aiAgents'], 'import');
    expect(r.scopes).toEqual(expect.arrayContaining([
      'okta.aiAgents.read',
      'okta.authorizationServers.read',
      ...RESOURCE_SERVER_FAMILIES.map(f => `okta.resourceServers.${f}.read`),
    ]));
    expect(r.scopes.some(s => s.endsWith('.manage'))).toBe(false);
    expect(r.adminRole).toBe('AI Agent Admin');
  });

  it('create/update: adds manage scopes, still AI Agent Admin', () => {
    for (const op of ['create', 'update'] as const) {
      const r = getRecommendations(['aiAgents'], op);
      expect(r.scopes).toEqual(expect.arrayContaining([
        'okta.aiAgents.manage',
        ...RESOURCE_SERVER_FAMILIES.map(f => `okta.resourceServers.${f}.manage`),
      ]));
      expect(r.adminRole).toBe('AI Agent Admin');
    }
  });

  it('full lifecycle: Super Admin, because destroy deactivates the agent first', () => {
    const r = getRecommendations(['aiAgents'], 'full_lifecycle');
    expect(r.adminRole).toBe('Super Admin');
    expect(r.notes.some(n => n.includes('deactivat'))).toBe(true);
  });

  it('combined with another category: Super Admin, with the AI Agent Admin alternative noted', () => {
    const r = getRecommendations(['aiAgents', 'groups'], 'create');
    expect(r.adminRole).toBe('Super Admin');
    expect(r.notes.some(n => n.includes('AI Agent Admin alongside Group Admin'))).toBe(true);
  });

  it('always notes app binding and manually added MCP servers', () => {
    const r = getRecommendations(['aiAgents'], 'create');
    expect(r.notes.some(n => n.includes('okta.apps.manage') && n.includes('Application Admin'))).toBe(true);
    expect(r.notes.some(n => n.includes('MCP'))).toBe(true);
  });

  it('does not claim custom-role support (no documented permission key)', () => {
    expect(getRecommendations(['aiAgents'], 'create').customRolePossible).toBe(false);
  });

  it('leaves other categories unchanged', () => {
    expect(getRecommendations(['groups'], 'create').adminRole).toBe('Group Admin');
  });
});

describe('resource counter', () => {
  const get = jest.fn();
  beforeEach(() => {
    get.mockReset();
    (getClient as jest.Mock).mockReturnValue({ get });
  });

  it('counts and pages a { data, _links.next } response (AI Agents V2 API)', async () => {
    get
      .mockResolvedValueOnce({ data: { data: [{ id: 'a1' }, { id: 'a2' }], _links: { next: 'https://x.okta.com/workload-principals/api/v2/ai-agents?after=a2' } }, headers: {} })
      .mockResolvedValueOnce({ data: { data: [{ id: 'a3' }], _links: { self: 'x' } }, headers: {} });
    const [res] = await countResources(['aiAgents'], () => {});
    expect(res.count).toBe(3);
    expect(res.sampleId).toBe('a1');
    expect(get).toHaveBeenNthCalledWith(1, '/workload-principals/api/v2/ai-agents', expect.anything());
    expect(get).toHaveBeenNthCalledWith(2, '/workload-principals/api/v2/ai-agents?after=a2', expect.anything());
  });

  it('still counts plain array responses paged by Link header', async () => {
    get
      .mockResolvedValueOnce({ data: [{ id: 'g1' }], headers: { link: '<https://x.okta.com/api/v1/groups?after=g1&limit=200>; rel="next"' } })
      .mockResolvedValueOnce({ data: [{ id: 'g2' }], headers: {} });
    const [res] = await countResources(['groups'], () => {});
    expect(res.count).toBe(2);
  });
});
