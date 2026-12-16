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
import { migrateAttributesForVersion } from '../main/api/sync-convert';

describe('v8.1.0 version registration', () => {
  it('includes 8.1.0 in SUPPORTED_VERSIONS', () => {
    expect(SUPPORTED_VERSIONS).toContain('8.1.0');
  });

  it('DEFAULT_VERSION is the newest supported version', () => {
    expect(DEFAULT_VERSION).toBe(SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1]);
  });

  it('isAvailableIn returns true for 8.1.0 in 8.1.0, false in 8.0.0', () => {
    expect(isAvailableIn('8.1.0', '8.1.0')).toBe(true);
    expect(isAvailableIn('8.1.0', '8.0.0')).toBe(false);
  });
});

describe('v8.1.0 attribute notes', () => {
  it('explains the okta_campaign Campaign Staging fix', () => {
    const notes = VERSION_ATTRIBUTE_NOTES['8.1.0'];
    expect(notes.some(n => n.includes('okta_campaign') && n.includes('STAGING_READY'))).toBe(true);
  });

  it('getAttributeNotesForVersion(8.1.0) is cumulative', () => {
    const all = getAttributeNotesForVersion('8.1.0');
    expect(all.some(n => n.includes('okta_authenticator_tac'))).toBe(true);
    expect(all.some(n => n.includes('Campaign Staging'))).toBe(true);
  });
});

describe('v8.1.0 carries forward 8.0.0 behavior', () => {
  it('adds no templates and no breaking changes of its own', () => {
    expect(VERSION_RESOURCE_ADDITIONS['8.1.0']).toEqual([]);
    expect(VERSION_BREAKING_CHANGES['8.1.0']).toEqual([]);
  });

  it('keeps the 8.0.0 breaking changes active for 8.1.0', () => {
    expect(getBreakingChangesForVersion('8.1.0').length).toBe(getBreakingChangesForVersion('8.0.0').length);
    const hcl = `resource "okta_policy_device_assurance_ios" "example" {
  name = "iOS"
}`;
    expect(migrateAttributesForVersion(hcl, '8.1.0').warnings.some(w => w.includes('platform = "IOS"'))).toBe(true);
  });

  it('keeps version-gated templates: removed examples stay hidden, 8.0.0 examples stay shown', () => {
    const configs = getAdditionsForVersion('8.1.0').map(a => a.config).join('\n');
    expect(configs).not.toContain('data "okta_device_assurance_policy"');
    expect(configs).not.toContain('resource "okta_behavior" ');
    expect(configs).toContain('resource "okta_policy_device_assurance_macos"');
  });
});

describe('v8.1.0 schema ground truth', () => {
  it('okta_campaign data source status documents the STAGING_* values only from 8.1.0', () => {
    const status = (v: string) => loadSchema(v).data_source_schemas.okta_campaign.block_types?.campaigns?.attributes?.status
      ?? loadSchema(v).data_source_schemas.okta_campaign.attributes?.status;
    expect(status('8.1.0')?.description).toContain('STAGING_READY');
    expect(status('8.0.0')?.description ?? '').not.toContain('STAGING_READY');
  });

  it('has the same resources and data sources as 8.0.0 (nothing added or removed)', () => {
    const a = loadSchema('8.0.0');
    const b = loadSchema('8.1.0');
    expect(Object.keys(b.resource_schemas).sort()).toEqual(Object.keys(a.resource_schemas).sort());
    expect(Object.keys(b.data_source_schemas).sort()).toEqual(Object.keys(a.data_source_schemas).sort());
  });
});
