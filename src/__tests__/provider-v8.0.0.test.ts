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
import { isKnownResource, getResourceSchema, loadSchema } from '../shared/schema-loader';
import { RESOURCE_DICTIONARY } from '../shared/resource-dictionary';
import { migrateAttributesForVersion } from '../main/api/sync-convert';
import { validateForExport } from '../main/api/validator';
import type { ValidatorAnalysis } from '../shared/types';

const PLATFORMS = ['android', 'chromeos', 'ios', 'macos', 'windows'];
const NEW_RESOURCES = [
  'okta_authenticator_tac',
  'okta_behavior_anomalous_device',
  'okta_behavior_anomalous_ip',
  'okta_behavior_anomalous_location',
  'okta_behavior_velocity',
  'okta_collection',
  'okta_collections_assignment',
  'okta_collections_resource',
  'okta_device_posture_check',
];

describe('v8.0.0 version registration', () => {
  it('includes 8.0.0 in SUPPORTED_VERSIONS', () => {
    expect(SUPPORTED_VERSIONS).toContain('8.0.0');
  });

  it('DEFAULT_VERSION is the newest supported version', () => {
    expect(DEFAULT_VERSION).toBe(SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1]);
  });

  it('isAvailableIn returns true for 8.0.0 in 8.0.0, false in 7.1.0', () => {
    expect(isAvailableIn('8.0.0', '8.0.0')).toBe(true);
    expect(isAvailableIn('8.0.0', '7.1.0')).toBe(false);
  });
});

describe('v8.0.0 schema ground truth', () => {
  it('new resources are known in 8.0.0 but not 7.1.0', () => {
    for (const r of NEW_RESOURCES) {
      expect(isKnownResource('8.0.0', r)).toBe(true);
      expect(isKnownResource('7.1.0', r)).toBe(false);
    }
  });

  it('okta_org data source is new in 8.0.0', () => {
    expect(loadSchema('8.0.0').data_source_schemas.okta_org).toBeDefined();
    expect(loadSchema('7.1.0').data_source_schemas.okta_org).toBeUndefined();
  });

  it('okta_device_assurance_policy data source was removed in 8.0.0', () => {
    expect(isKnownResource('7.1.0', 'okta_device_assurance_policy')).toBe(true);
    expect(isKnownResource('8.0.0', 'okta_device_assurance_policy')).toBe(false);
  });

  it('device assurance platform is now required', () => {
    for (const p of PLATFORMS) {
      expect(getResourceSchema('8.0.0', `okta_policy_device_assurance_${p}`)?.attributes?.platform?.required).toBe(true);
    }
  });

  it('okta_policy_rule_profile_enrollment requires type and moved settings under actions', () => {
    const schema = getResourceSchema('8.0.0', 'okta_policy_rule_profile_enrollment');
    expect(schema?.attributes?.type?.required).toBe(true);
    expect(schema?.attributes?.inline_hook_id).toBeUndefined();
    expect(schema?.block_types?.actions?.block_types?.profile_enrollment).toBeDefined();
  });
});

describe('v8.0.0 version-gated templates', () => {
  const configsFor = (v: string) => getAdditionsForVersion(v).map(a => a.config).join('\n');

  it('shows the old device assurance data source only before 8.0.0', () => {
    expect(configsFor('7.1.0')).toContain('data "okta_device_assurance_policy"');
    expect(configsFor('8.0.0')).not.toContain('data "okta_device_assurance_policy"');
  });

  it('shows the per-platform device assurance example from 8.0.0', () => {
    expect(configsFor('8.0.0')).toContain('resource "okta_policy_device_assurance_macos"');
    expect(configsFor('7.1.0')).not.toContain('resource "okta_policy_device_assurance_macos"');
  });

  it('swaps okta_behavior for the typed behavior resources at 8.0.0', () => {
    expect(configsFor('7.1.0')).toContain('resource "okta_behavior" ');
    expect(configsFor('8.0.0')).not.toContain('resource "okta_behavior" ');
    expect(configsFor('8.0.0')).toContain('resource "okta_behavior_velocity"');
  });

  it('identity source examples only render from 6.11.0', () => {
    expect(configsFor('6.10.0')).not.toContain('"okta_identity_source_group"');
    expect(configsFor('6.11.0')).toContain('"okta_identity_source_group"');
  });

  it('has templates for every new 8.0.0 resource', () => {
    const text = VERSION_RESOURCE_ADDITIONS['8.0.0'].map(a => a.config).join('\n');
    for (const r of [...NEW_RESOURCES, 'okta_org']) {
      expect(text).toContain(`"${r}"`);
    }
  });
});

describe('v8.0.0 attribute notes', () => {
  const notes = () => VERSION_ATTRIBUTE_NOTES['8.0.0'];

  it('covers the breaking changes, deprecation and DPoP fix', () => {
    expect(notes().some(n => n.includes('okta_policy_device_assurance') && n.includes('platform'))).toBe(true);
    expect(notes().some(n => n.includes('okta_policy_rule_profile_enrollment') && n.includes('destroy'))).toBe(true);
    expect(notes().some(n => n.includes('DEPRECATED okta_behavior'))).toBe(true);
    expect(notes().some(n => n.includes('DPoP'))).toBe(true);
  });

  it('getAttributeNotesForVersion(8.0.0) is cumulative', () => {
    const all = getAttributeNotesForVersion('8.0.0');
    expect(all.some(n => n.includes('okta_request_conditions'))).toBe(true);
    expect(all.some(n => n.includes('okta_authenticator_tac'))).toBe(true);
  });
});

describe('v8.0.0 structured breaking changes', () => {
  it('every flagged attribute existed in 7.1.0 and is gone from the top level in 8.0.0', () => {
    for (const c of VERSION_BREAKING_CHANGES['8.0.0'].filter(c => !c.whenMissing)) {
      expect(getResourceSchema('7.1.0', c.resource)?.attributes?.[c.attribute]).toBeDefined();
      expect(getResourceSchema('8.0.0', c.resource)?.attributes?.[c.attribute]).toBeUndefined();
    }
  });

  it('every whenMissing attribute is required in 8.0.0 and was not settable in 7.1.0', () => {
    const missing = VERSION_BREAKING_CHANGES['8.0.0'].filter(c => c.whenMissing);
    expect(missing.map(c => c.resource).sort()).toEqual(PLATFORMS.map(p => `okta_policy_device_assurance_${p}`).sort());
    for (const c of missing) {
      expect(getResourceSchema('8.0.0', c.resource)?.attributes?.[c.attribute]?.required).toBe(true);
      const old = getResourceSchema('7.1.0', c.resource)?.attributes?.[c.attribute];
      expect(old?.required || old?.optional).toBeFalsy();
    }
  });

  it('flags a device assurance block that never set an old attribute but lacks platform', async () => {
    const hcl = `resource "okta_policy_device_assurance_ios" "example" {
  name      = "iOS"
  jailbreak = false
}`;
    expect(migrateAttributesForVersion(hcl, '8.0.0').warnings.some(w => w.includes('platform = "IOS"'))).toBe(true);
    const stubAnalyze = async (): Promise<ValidatorAnalysis> => ({ findings: [], fixedMaskedFiles: {} });
    const result = await validateForExport({ 'main.tf': hcl }, '8.0.0', stubAnalyze);
    const finding = result.findings.find(f => f.title === 'platform is now required');
    expect(finding?.severity).toBe('error');
    expect(migrateAttributesForVersion(hcl, '7.1.0').warnings).toEqual([]);
  });

  it('device assurance and profile enrollment findings are errors (old config cannot plan)', () => {
    expect(VERSION_BREAKING_CHANGES['8.0.0'].every(c => c.severity === 'error')).toBe(true);
  });

  it('does not apply before 8.0.0', () => {
    expect(getBreakingChangesForVersion('7.1.0').some(c => c.resource === 'okta_policy_rule_profile_enrollment')).toBe(false);
  });

  it('Sync warns on old device assurance attributes and leaves them for manual fix', () => {
    const hcl = `resource "okta_policy_device_assurance_windows" "example" {
  name                        = "Windows"
  os_version                  = "10.0.19045"
  screenlock_type             = ["BIOMETRIC"]
  tpsp_secure_boot_enabled    = true
}`;
    const { content, warnings } = migrateAttributesForVersion(hcl, '8.0.0');
    expect(content).toBe(hcl);
    expect(warnings.some(w => w.includes('os_version') && w.includes('minimum'))).toBe(true);
    expect(warnings.some(w => w.includes('screen_lock_type'))).toBe(true);
    expect(warnings.some(w => w.includes('tpsp_secure_boot_enabled') && w.includes('dtc'))).toBe(true);
    expect(warnings.every(w => w.includes('platform = "WINDOWS"'))).toBe(true);
  });

  it('does not flag an already-migrated config with nested attributes of the same name', () => {
    const hcl = `resource "okta_policy_rule_profile_enrollment" "example" {
  policy_id = "rst123"
  type      = "PROFILE_ENROLLMENT"
  actions {
    profile_enrollment {
      access              = "ALLOW"
      unknown_user_action = "REGISTER"
      ui_schema_id        = "uis123"
    }
  }
}

resource "okta_policy_device_assurance_macos" "example" {
  platform = "MACOS"
  os_version {
    minimum = "14.0"
  }
}`;
    expect(migrateAttributesForVersion(hcl, '8.0.0').warnings).toEqual([]);
  });

  it('Validate flags the old flat profile enrollment attributes', async () => {
    const files = {
      'main.tf': `resource "okta_policy_rule_profile_enrollment" "example" {
  policy_id           = "rst123"
  inline_hook_id      = "cal123"
  unknown_user_action = "REGISTER"
}`,
    };
    const stubAnalyze = async (): Promise<ValidatorAnalysis> => ({ findings: [], fixedMaskedFiles: {} });
    const result = await validateForExport(files, '8.0.0', stubAnalyze);
    expect(result.findings.some(f => f.explanation.includes('pre_registration_inline_hooks'))).toBe(true);
    expect(result.findings.some(f => f.title.includes('unknown_user_action'))).toBe(true);
  });
});

describe('v8.0.0 resource dictionary', () => {
  it('lists every new resource and the okta_org data source', () => {
    const names = new Set(RESOURCE_DICTIONARY.map(e => e.terraformResource));
    for (const r of [...NEW_RESOURCES, 'okta_org']) {
      expect(names.has(r)).toBe(true);
    }
  });
});

describe('breaking-change matching ignores braces in strings and comments', () => {
  const stubAnalyze = async (): Promise<ValidatorAnalysis> => ({ findings: [], fixedMaskedFiles: {} });

  it('an unbalanced { in a comment or string does not hide later top-level attributes', async () => {
    const hcl = `resource "okta_policy_rule_profile_enrollment" "example" {
  # old {
  policy_id      = "rst123" # see {docs
  inline_hook_id = "cal123"
}`;
    expect(migrateAttributesForVersion(hcl, '8.0.0').warnings.some(w => w.includes('inline_hook_id'))).toBe(true);
    const result = await validateForExport({ 'main.tf': hcl.replace('# old {', 'name = "use {"') }, '8.0.0', stubAnalyze);
    expect(result.findings.some(f => f.title.includes('inline_hook_id'))).toBe(true);
  });

  it('an unbalanced } in a comment does not expose nested attributes', () => {
    const hcl = `resource "okta_role_subscription" "example" {
  # }
  sub {
    status = "nested"
  }
}`;
    const { content, warnings } = migrateAttributesForVersion(hcl, '8.0.0');
    expect(content).toBe(hcl);
    expect(warnings).toEqual([]);
  });

  it('astral characters in a nested block do not misalign the rename splice', () => {
    const hcl = `resource "okta_role_subscription" "example" {
  meta {
    note = "\u{1F680}\u{1F680}"
  }
  role_type = "SUPER_ADMIN"
}`;
    const { content } = migrateAttributesForVersion(hcl, '7.0.0');
    expect(content).toContain('  role_ref = "SUPER_ADMIN"');
    expect(content).not.toContain('= =');
  });
});
