// Ensures every resource/data-source name used in OTTO's own HCL templates
// exists in the current provider schema. Prevents hallucinated resource names
// from shipping in generated code (e.g. okta_app_group_push_now).
import * as fs from 'fs';
import * as path from 'path';
import { isKnownResource } from '../shared/schema-loader';
import { DEFAULT_VERSION, SUPPORTED_VERSIONS, getAdditionsForVersion } from '../shared/versions';

const TEMPLATE_FILES = [
  'src/renderer/components/ProviderBlock.tsx',
  'src/renderer/components/BestPractices.tsx',
  // versions.ts is checked per version below: its templates are version-gated.
  'src/main/api/claude.ts',
];

function extractOktaResourceNames(content: string): string[] {
  const pattern = /(?:resource|data)\s+"(okta_[a-z_]+)"/g;
  const names: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = pattern.exec(content)) !== null) {
    names.push(m[1]);
  }
  return [...new Set(names)];
}

const root = path.resolve(__dirname, '../..');

describe('HCL template resource name accuracy', () => {
  for (const relPath of TEMPLATE_FILES) {
    const content = fs.readFileSync(path.join(root, relPath), 'utf8');
    const names = extractOktaResourceNames(content);

    describe(path.basename(relPath), () => {
      for (const name of names) {
        test(`${name} is in ${DEFAULT_VERSION} schema`, () => {
          expect(isKnownResource(DEFAULT_VERSION, name)).toBe(true);
        });
      }
    });
  }
});

// Base templates in ProviderBlock render for every selected version, and
// version additions render from their version until `until`. Check each one
// against every version it is actually shown for, not just DEFAULT_VERSION —
// otherwise a resource added or removed mid-range ships broken HCL to anyone
// who selects an older or newer version.
describe('templates are valid for every version they render in', () => {
  const baseContent = fs.readFileSync(path.join(root, 'src/renderer/components/ProviderBlock.tsx'), 'utf8');
  const baseNames = extractOktaResourceNames(baseContent);

  for (const version of SUPPORTED_VERSIONS) {
    test(`base ProviderBlock templates exist in ${version}`, () => {
      expect(baseNames.filter(n => !isKnownResource(version, n))).toEqual([]);
    });

    test(`version additions shown for ${version} exist in ${version}`, () => {
      const names = extractOktaResourceNames(getAdditionsForVersion(version).map(a => a.config).join('\n'));
      expect(names.filter(n => !isKnownResource(version, n))).toEqual([]);
    });
  }
});
