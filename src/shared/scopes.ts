import { ManagedResourceType } from './types';

// Okta OAuth2 API scopes available for service apps (client credentials flow)
// Source: https://developer.okta.com/docs/api/oauth2
export interface ScopeRequirement {
  resourceType: ManagedResourceType;
  readScope: string | null;    // null = no OAuth scope exists, API key only
  manageScope: string | null;  // null = no OAuth scope exists, API key only
  adminRole: string;           // minimum standard admin role needed
  customRoleSupported: boolean; // can a custom admin role be used?
  customRolePermission?: string; // the custom role permission key, if applicable
  apiKeyOnly?: boolean;        // true if this resource has NO OAuth scope at all
  notes?: string;
}

export const SCOPE_REQUIREMENTS: ScopeRequirement[] = [
  // Core resources — all have OAuth scopes
  { resourceType: 'users', readScope: 'okta.users.read', manageScope: 'okta.users.manage', adminRole: 'Group Admin', customRoleSupported: true, customRolePermission: 'okta.users.manage' },
  { resourceType: 'groups', readScope: 'okta.groups.read', manageScope: 'okta.groups.manage', adminRole: 'Group Admin', customRoleSupported: true, customRolePermission: 'okta.groups.manage' },
  { resourceType: 'applications', readScope: 'okta.apps.read', manageScope: 'okta.apps.manage', adminRole: 'Application Admin', customRoleSupported: true, customRolePermission: 'okta.apps.manage' },
  { resourceType: 'authServers', readScope: 'okta.authorizationServers.read', manageScope: 'okta.authorizationServers.manage', adminRole: 'API Access Management Admin', customRoleSupported: true, customRolePermission: 'okta.authorizationServers.manage' },
  { resourceType: 'policies', readScope: 'okta.policies.read', manageScope: 'okta.policies.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Policy management requires Super Admin — custom roles cannot manage policies' },
  { resourceType: 'idps', readScope: 'okta.idps.read', manageScope: 'okta.idps.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.idps.manage' },

  // Security
  { resourceType: 'authenticators', readScope: 'okta.authenticators.read', manageScope: 'okta.authenticators.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Authenticator management requires Super Admin' },
  { resourceType: 'behaviors', readScope: 'okta.behaviors.read', manageScope: 'okta.behaviors.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Behavior rules require Super Admin' },
  { resourceType: 'captchas', readScope: 'okta.captchas.read', manageScope: 'okta.captchas.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'CAPTCHA configuration requires Super Admin' },

  // Infrastructure
  { resourceType: 'networkZones', readScope: 'okta.networkZones.read', manageScope: 'okta.networkZones.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Network zones require Super Admin — no custom role permission available' },
  { resourceType: 'trustedOrigins', readScope: 'okta.trustedOrigins.read', manageScope: 'okta.trustedOrigins.manage', adminRole: 'Super Admin', customRoleSupported: false },
  { resourceType: 'domains', readScope: 'okta.domains.read', manageScope: 'okta.domains.manage', adminRole: 'Super Admin', customRoleSupported: false },
  { resourceType: 'emailDomains', readScope: 'okta.emailDomains.read', manageScope: 'okta.emailDomains.manage', adminRole: 'Super Admin', customRoleSupported: false },
  { resourceType: 'brands', readScope: 'okta.brands.read', manageScope: 'okta.brands.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.customizations.manage' },

  // Hooks & streams
  { resourceType: 'eventHooks', readScope: 'okta.eventHooks.read', manageScope: 'okta.eventHooks.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.eventHooks.manage' },
  { resourceType: 'inlineHooks', readScope: 'okta.inlineHooks.read', manageScope: 'okta.inlineHooks.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.inlineHooks.manage' },
  { resourceType: 'logStreams', readScope: 'okta.logStreams.read', manageScope: 'okta.logStreams.manage', adminRole: 'Super Admin', customRoleSupported: false },

  // Advanced
  { resourceType: 'devices', readScope: 'okta.devices.read', manageScope: 'okta.devices.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.devices.manage' },
  { resourceType: 'profileMappings', readScope: 'okta.profileMappings.read', manageScope: 'okta.profileMappings.manage', adminRole: 'Super Admin', customRoleSupported: false },
  { resourceType: 'customRoles', readScope: 'okta.roles.read', manageScope: 'okta.roles.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.roles.manage' },
  { resourceType: 'realms', readScope: 'okta.realms.read', manageScope: 'okta.realms.manage', adminRole: 'Super Admin', customRoleSupported: true, customRolePermission: 'okta.realms.manage' },
  { resourceType: 'features', readScope: 'okta.features.read', manageScope: 'okta.features.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Feature flags require Super Admin' },
  { resourceType: 'pushProviders', readScope: 'okta.pushProviders.read', manageScope: 'okta.pushProviders.manage', adminRole: 'Super Admin', customRoleSupported: false },
  { resourceType: 'identitySources', readScope: 'okta.identitySources.read', manageScope: 'okta.identitySources.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Identity source management requires Super Admin' },

  // Org settings
  { resourceType: 'orgSettings', readScope: 'okta.orgs.read', manageScope: 'okta.orgs.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Org settings require Super Admin' },

  // Governance (OIG) — requires Okta Identity Governance license
  { resourceType: 'governance', readScope: 'okta.governance.accessCertifications.read', manageScope: 'okta.governance.accessCertifications.manage', adminRole: 'Super Admin', customRoleSupported: false, notes: 'Governance resources require OIG license and Super Admin' },

  // Okta for AI Agents. Scopes: developer.okta.com/docs/guides/terraform-o4aa-resources.
  // AI Agent Admin is a standalone role, not a rung on roleHierarchy; getRecommendations resolves it.
  { resourceType: 'aiAgents', readScope: 'okta.aiAgents.read', manageScope: 'okta.aiAgents.manage', adminRole: 'AI Agent Admin', customRoleSupported: false, notes: 'Okta for AI Agents: custom roles are possible (e.g. Manage third-party MCP Servers) but Okta does not document the permission keys, so OTTO does not recommend one' },
];

// Okta for AI Agents resource-server scope families, bundled under the aiAgents category.
// MCP servers, API servers, client auth settings, Agent Gateway (virtual MCP servers).
// okta_connection also needs the scopes of whichever of these it connects to.
const AI_AGENTS_RESOURCE_SERVER_SCOPES = ['mcpServers', 'apiServers', 'clientAuthSettings', 'virtualMcpServers'];

// Plain-language form of the aiAgents role rule in getRecommendations, for the AI prompts. Keep the two in step.
export const AI_AGENTS_ROLE_RULE = 'AI Agent Admin when aiAgents is the only category (import, create or update); Super Admin when combined with other categories or for full_lifecycle. When combined and the other categories need less than Super Admin, AI Agent Admin alongside that role also works.';

// Resources that have NO OAuth scope — can only be managed with API key
// These endpoints exist but Okta doesn't expose OAuth scopes for them
export const API_KEY_ONLY_ENDPOINTS = [
  { endpoint: '/api/v1/meta/schemas/*', label: 'User/Group Schemas', reason: 'No OAuth scope available for schema management — use API key' },
  { endpoint: '/api/v1/templates/*', label: 'SMS Templates', reason: 'No OAuth scope for template management — use API key' },
  { endpoint: '/api/v1/threats/*', label: 'Threat Insight', reason: 'No OAuth scope for threat insight — use API key' },
  { endpoint: '/api/v1/api-tokens', label: 'API Tokens', reason: 'No OAuth scope for API token management — use API key' },
];

// Standard Okta admin roles
export const STANDARD_ADMIN_ROLES = [
  { role: 'Super Admin', description: 'Full access — can perform all admin tasks. Required for most Terraform operations.' },
  { role: 'Org Admin', description: 'Organization-wide settings, users, groups, apps, policies. Cannot grant admin access.' },
  { role: 'Application Admin', description: 'Manage assigned applications, user assignments, and app settings.' },
  { role: 'Group Admin', description: 'Manage assigned groups, add/remove users, edit group settings.' },
  { role: 'API Access Management Admin', description: 'Manage authorization servers, scopes, claims, and policies.' },
  { role: 'Help Desk Admin', description: 'Password resets, MFA resets, user activation/deactivation for assigned groups.' },
  { role: 'Read-only Admin', description: 'View-only access across users, groups, apps, and policies.' },
  { role: 'Report Admin', description: 'View and run reports, read-only system log access.' },
];

/**
 * Get recommended scopes and admin roles for selected resources.
 */
export function getRecommendations(
  selectedResources: ManagedResourceType[],
  operation: 'import' | 'create' | 'update' | 'full_lifecycle'
): {
  scopes: string[];
  adminRole: string;
  customRolePossible: boolean;
  customRolePermissions: string[];
  apiKeyOnlyWarnings: string[];
  customRoleWarnings: string[];
  notes: string[];
} {
  const needsWrite = operation !== 'import';
  const scopes = new Set<string>();
  const customPerms = new Set<string>();
  const apiKeyWarnings: string[] = [];
  const notes: string[] = [];
  let highestRole = 'Read-only Admin';
  let allCustomRoleSupported = true;

  // Always need orgs.read
  scopes.add('okta.orgs.read');

  const roleHierarchy = ['Read-only Admin', 'Help Desk Admin', 'Group Admin', 'Application Admin', 'API Access Management Admin', 'Org Admin', 'Super Admin'];

  for (const type of selectedResources) {
    const req = SCOPE_REQUIREMENTS.find(s => s.resourceType === type);
    if (!req) continue;

    // Add scopes
    if (req.readScope) scopes.add(req.readScope);
    if (needsWrite && req.manageScope) scopes.add(req.manageScope);

    // Track admin role
    const roleIdx = roleHierarchy.indexOf(req.adminRole);
    const currentIdx = roleHierarchy.indexOf(highestRole);
    if (roleIdx > currentIdx) highestRole = req.adminRole;

    // Track custom role support
    if (!req.customRoleSupported) {
      allCustomRoleSupported = false;
      if (req.notes) notes.push(req.notes);
    }
    if (req.customRolePermission) {
      customPerms.add(req.customRolePermission);
    }
  }

  // Add supplementary scopes for sub-resources bundled under parent types
  const hasUsers = selectedResources.includes('users');
  const hasGroups = selectedResources.includes('groups');
  if (hasUsers) {
    // User Types have their own OAuth scopes separate from okta.users.*
    scopes.add('okta.userTypes.read');
    if (needsWrite) scopes.add('okta.userTypes.manage');
  }

  // Okta for AI Agents
  if (selectedResources.includes('aiAgents')) {
    for (const family of AI_AGENTS_RESOURCE_SERVER_SCOPES) {
      scopes.add(`okta.resourceServers.${family}.read`);
      if (needsWrite) scopes.add(`okta.resourceServers.${family}.manage`);
    }
    // A2A server registrations reference an authorization server
    scopes.add('okta.authorizationServers.read');

    // highestRole here reflects only the other selected categories ('AI Agent Admin' is not on roleHierarchy)
    if (operation === 'full_lifecycle') {
      highestRole = 'Super Admin';
      notes.push('Okta for AI Agents: terraform destroy deactivates an AI agent before deleting it, and Okta documents that deactivation requires Super Admin. Use AI Agent Admin if you never destroy.');
    } else if (highestRole !== 'Read-only Admin') {
      // Only a real alternative when the other categories need less than Super Admin
      if (highestRole !== 'Super Admin') {
        notes.push(`Okta for AI Agents: instead of Super Admin you can assign AI Agent Admin alongside ${highestRole}.`);
      }
      highestRole = 'Super Admin';
    } else {
      highestRole = 'AI Agent Admin';
    }
    notes.push('Okta for AI Agents: binding an AI agent to an existing app (sign_on_provider) also needs okta.apps.manage and Application Admin.');
    notes.push('Okta for AI Agents: Okta documents that manually adding an MCP server needs Super Admin or a custom role with the Manage third-party MCP Servers permission, so okta_mcp_server may fail with AI Agent Admin alone.');
  }

  // Check for API-key-only endpoints that might be needed
  if (hasUsers || hasGroups) {
    apiKeyWarnings.push('User/Group Schema properties (okta_user_schema_property, okta_group_schema_property) have no OAuth scope — requires API key');
  }

  // Custom admin role limitations for groups
  const customRoleWarnings: string[] = [];
  if (hasGroups && allCustomRoleSupported) {
    customRoleWarnings.push(
      'Custom admins cannot manage groups that are assigned to an admin role. If a group grants admin privileges, only a Super Admin or standard Group Admin with explicit assignment can modify it.'
    );
    customRoleWarnings.push(
      'Custom admins cannot modify group membership for groups containing users with admin roles. This is an Okta privilege escalation prevention mechanism.'
    );
  }

  return {
    scopes: [...scopes].sort(),
    adminRole: highestRole,
    customRolePossible: allCustomRoleSupported,
    customRolePermissions: [...customPerms].sort(),
    apiKeyOnlyWarnings: apiKeyWarnings,
    customRoleWarnings,
    notes,
  };
}

// Endpoint-specific permission requirements (for probe error diagnosis)
const ENDPOINT_PERMISSION_MAP: Record<string, string> = {
  '/api/v1/meta/schemas': 'Requires Super Admin role — no dedicated OAuth scope for schema management',
  '/api/v1/templates': 'Requires Super Admin role — no dedicated OAuth scope for template management',
  '/api/v1/threats': 'Requires Super Admin role — no dedicated OAuth scope for threat insight',
  '/api/v1/api-tokens': 'Requires Super Admin role — API token management is admin-only',
};

/**
 * Diagnose a probe failure and suggest the fix.
 */
export function diagnoseProbeFailure(
  endpoint: string,
  label: string,
  httpStatus: number | undefined,
  errorCode: string | undefined,
  _grantedScopes?: string[]
): string {
  // Check endpoint-specific requirements
  const endpointReq = Object.entries(ENDPOINT_PERMISSION_MAP).find(([path]) =>
    endpoint.includes(path)
  );
  if ((httpStatus === 403 || httpStatus === 401) && endpointReq) {
    return endpointReq[1];
  }

  // Find matching resource type
  const scopeReq = SCOPE_REQUIREMENTS.find(s => {
    const labelLower = label.toLowerCase();
    return labelLower.includes(s.resourceType.toLowerCase()) ||
      labelLower.includes(s.resourceType.replace(/s$/, '').toLowerCase()) ||
      // Multi-word labels ("AI Agents") against camelCase types ("aiAgents")
      labelLower.replace(/ /g, '') === s.resourceType.toLowerCase();
  });

  if (httpStatus === 401 && errorCode === 'E0000015') {
    return 'Feature not licensed — this API requires a feature not enabled on your org.';
  }

  if (httpStatus === 401) {
    return 'Unauthorized — API token may lack required scope or is expired.';
  }

  if (httpStatus === 403) {
    return scopeReq
      ? `Forbidden — requires "${scopeReq.adminRole}" admin role.`
      : 'Forbidden — insufficient admin privileges.';
  }

  return `HTTP ${httpStatus ?? '?'} error.`;
}
