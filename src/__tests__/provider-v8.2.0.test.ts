import {
  SUPPORTED_VERSIONS,
  DEFAULT_VERSION,
  VERSION_RESOURCE_ADDITIONS,
  VERSION_ATTRIBUTE_NOTES,
  VERSION_BREAKING_CHANGES,
  getAdditionsForVersion,
  getAttributeNotesForVersion,
  getBreakingChangesForVersion,
  isAvailableIn,
} from '../shared/versions';
import { loadSchema } from '../shared/schema-loader';
import { RESOURCE_DICTIONARY } from '../shared/resource-dictionary';
import { migrateAttributesForVersion } from '../main/api/sync-convert';

const NEW_TEMPLATE_RESOURCES = [
  'okta_behavior_new_asn',
  'okta_attack_protection_authenticator_settings',
  'okta_user_lockout_settings',
  'okta_breached_credential_protection',
  'okta_first_party_app_settings',
  'okta_app_interclient_trust',
  'okta_certificate_authority_mapping',
];

describe('v8.2.0 version registration', () => {
  it('includes 8.2.0 in SUPPORTED_VERSIONS', () => {
    expect(SUPPORTED_VERSIONS).toContain('8.2.0');
  });

  it('DEFAULT_VERSION is the newest supported version', () => {
    expect(DEFAULT_VERSION).toBe('8.2.0');
    expect(DEFAULT_VERSION).toBe(SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1]);
  });

  it('isAvailableIn returns true for 8.2.0 in 8.2.0, false in 8.1.0', () => {
    expect(isAvailableIn('8.2.0', '8.2.0')).toBe(true);
    expect(isAvailableIn('8.2.0', '8.1.0')).toBe(false);
  });
});

describe('v8.2.0 templates', () => {
  it('only appear from 8.2.0 onward', () => {
    const at = (v: string) => getAdditionsForVersion(v).map(a => a.config).join('\n');
    for (const r of NEW_TEMPLATE_RESOURCES) {
      expect(at('8.2.0')).toContain(`resource "${r}"`);
      expect(at('8.1.0')).not.toContain(`resource "${r}"`);
    }
  });

  it('every templated resource exists in the 8.2.0 schema and not in 8.1.0', () => {
    const next = loadSchema('8.2.0').resource_schemas;
    const prev = loadSchema('8.1.0').resource_schemas;
    for (const r of NEW_TEMPLATE_RESOURCES) {
      expect(next[r]).toBeDefined();
      expect(prev[r]).toBeUndefined();
    }
  });

  it('every attribute used in a template exists in the schema', () => {
    const schema = loadSchema('8.2.0').resource_schemas;
    const config = VERSION_RESOURCE_ADDITIONS['8.2.0'].map(a => a.config).join('\n');
    for (const m of config.matchAll(/# resource "(\w+)" "\w+" \{([\s\S]*?)\n# \}/g)) {
      const names = new Set<string>();
      const walk = (s: any) => {
        Object.keys(s.attributes ?? {}).forEach(n => names.add(n));
        Object.values<any>(s.block_types ?? {}).forEach(walk);
        Object.keys(s.block_types ?? {}).forEach(n => names.add(n));
      };
      walk(schema[m[1]]);
      for (const attr of m[2].matchAll(/^#\s+(\w+)\s+=/gm)) {
        expect([m[1], attr[1], names.has(attr[1])]).toEqual([m[1], attr[1], true]);
      }
    }
  });
});

describe('v8.2.0 attribute notes', () => {
  const notes = () => VERSION_ATTRIBUTE_NOTES['8.2.0'];

  it('documents the Okta for AI Agents resources', () => {
    expect(notes().some(n => n.includes('okta_ai_agent') && n.includes('okta_mcp_server'))).toBe(true);
  });

  it('documents the app_read_batching provider argument', () => {
    expect(notes().some(n => n.includes('app_read_batching'))).toBe(true);
  });

  it('documents the okta_authenticator settings and schema-property fixes', () => {
    expect(notes().some(n => n.includes('okta_authenticator') && n.includes('tokenSettings'))).toBe(true);
    expect(notes().some(n => n.includes('okta_user_schema_property') && n.includes('serialized'))).toBe(true);
  });

  it('getAttributeNotesForVersion(8.2.0) is cumulative', () => {
    const all = getAttributeNotesForVersion('8.2.0');
    expect(all.some(n => n.includes('Campaign Staging'))).toBe(true);
    expect(all.some(n => n.includes('app_read_batching'))).toBe(true);
  });

  it('every resource or data source named in the notes exists in the 8.2.0 schema', () => {
    const s = loadSchema('8.2.0');
    // Names ending in "_" are placeholders such as okta_policy_device_assurance_<platform>
    const named = new Set(notes().flatMap(n => [...n.matchAll(/okta_\w+/g)].map(m => m[0])).filter(n => !n.endsWith('_')));
    expect(named.size).toBeGreaterThan(40);
    const missing = [...named].filter(n => !s.resource_schemas[n] && !s.data_source_schemas[n]);
    expect(missing).toEqual([]);
  });
});

describe('v8.2.0 carries forward 8.0.0 behavior', () => {
  it('adds no breaking changes of its own and keeps the 8.0.0 ones', () => {
    expect(VERSION_BREAKING_CHANGES['8.2.0']).toEqual([]);
    expect(getBreakingChangesForVersion('8.2.0').length).toBe(getBreakingChangesForVersion('8.0.0').length);
    const hcl = `resource "okta_policy_device_assurance_ios" "example" {
  name = "iOS"
}`;
    expect(migrateAttributesForVersion(hcl, '8.2.0').warnings.some(w => w.includes('platform = "IOS"'))).toBe(true);
  });

  it('keeps version-gated templates: removed examples stay hidden, 8.0.0 examples stay shown', () => {
    const configs = getAdditionsForVersion('8.2.0').map(a => a.config).join('\n');
    expect(configs).not.toContain('data "okta_device_assurance_policy"');
    expect(configs).toContain('resource "okta_policy_device_assurance_macos"');
  });
});

describe('v8.2.0 schema ground truth', () => {
  const prev = loadSchema('8.1.0');
  const next = loadSchema('8.2.0');

  it('only adds resources and data sources; nothing is removed', () => {
    for (const k of Object.keys(prev.resource_schemas)) expect(next.resource_schemas[k]).toBeDefined();
    for (const k of Object.keys(prev.data_source_schemas)) expect(next.data_source_schemas[k]).toBeDefined();
    expect(Object.keys(next.resource_schemas).length).toBe(Object.keys(prev.resource_schemas).length + 28);
    expect(Object.keys(next.data_source_schemas).length).toBe(Object.keys(prev.data_source_schemas).length + 62);
  });

  it('existing resources keep the same top-level attributes (no migrations needed)', () => {
    for (const [name, res] of Object.entries(prev.resource_schemas)) {
      expect(Object.keys(next.resource_schemas[name].attributes ?? {}).sort()).toEqual(Object.keys(res.attributes ?? {}).sort());
    }
  });
});

describe('v8.2.0 resource dictionary', () => {
  it('maps every resource new in 8.2.0', () => {
    const prev = loadSchema('8.1.0').resource_schemas;
    const mapped = new Set(RESOURCE_DICTIONARY.map(e => e.terraformResource));
    const added = Object.keys(loadSchema('8.2.0').resource_schemas).filter(r => !prev[r]);
    expect(added.length).toBe(28);
    expect(added.filter(r => !mapped.has(r))).toEqual([]);
  });
});
