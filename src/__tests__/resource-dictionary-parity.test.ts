import { RESOURCE_DICTIONARY } from '../shared/resource-dictionary';
import { SUPPORTED_VERSIONS } from '../shared/versions';
import { loadSchema } from '../shared/schema-loader';

// OTTO aims to be 1:1 with the provider. When the schema-sync bot lands a new
// provider version, this fails until every new resource is mapped to a category.
describe('resource dictionary parity with the provider', () => {
  const latest = SUPPORTED_VERSIONS[SUPPORTED_VERSIONS.length - 1];
  const schema = loadSchema(latest);
  const mapped = new Set(RESOURCE_DICTIONARY.map(e => e.terraformResource));

  it(`maps every resource in provider v${latest}`, () => {
    const missing = Object.keys(schema.resource_schemas).filter(r => !mapped.has(r));
    expect(missing).toEqual([]);
  });

  it('has no entries that are neither a resource nor a data source in the latest schema', () => {
    const unknown = [...mapped].filter(r => !schema.resource_schemas[r] && !schema.data_source_schemas[r]);
    expect(unknown).toEqual([]);
  });

  it('has no duplicate entries', () => {
    const names = RESOURCE_DICTIONARY.map(e => e.terraformResource);
    expect(names.length).toBe(new Set(names).size);
  });
});
