import { writeFileSync, mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { parseLogFile } from '../main/api/log-parser';

function writeLog(lines: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'log-parser-test-'));
  const filePath = join(dir, 'trace.log');
  writeFileSync(filePath, lines.join('\n'));
  return filePath;
}

const PREFIX = '2026-08-11T12:39:22.269-0700 [DEBUG] provider.terraform-provider-okta_v6.4.0:';

describe('parseLogFile — OAuth2/DPoP error bodies', () => {
  it('captures error/error_description fields from OAuth2 token endpoint failures', async () => {
    const filePath = writeLog([
      `${PREFIX} 2026/08/11 12:39:22 [DEBUG] performing request: method=POST url=https://unconv.okta.com/oauth2/v1/token`,
      `${PREFIX} HTTP/2.0 400 Bad Request`,
      `${PREFIX} {`,
      `${PREFIX}  "error": "invalid_dpop_proof",`,
      `${PREFIX}  "error_description": "The DPoP proof JWT header is missing."`,
      `${PREFIX} }`,
    ]);

    const result = await parseLogFile(filePath);

    expect(result.errorsByStatus[400]).toBe(1);
    const detail = result.errorDetails.find(e => e.httpStatus === 400);
    expect(detail?.oktaErrorCode).toBe('invalid_dpop_proof');
    expect(detail?.message).toBe('The DPoP proof JWT header is missing.');

    const dpopIssue = result.issues.find(i => i.title.toLowerCase().includes('dpop'));
    expect(dpopIssue).toBeDefined();
    expect(dpopIssue?.severity).toBe('critical');
  });

  it('normalizes the oauth2 token endpoint instead of leaking the full org URL', async () => {
    const filePath = writeLog([
      `${PREFIX} 2026/08/11 12:39:22 [DEBUG] performing request: method=POST url=https://unconv.okta.com/oauth2/v1/token`,
      `${PREFIX} HTTP/2.0 400 Bad Request`,
      `${PREFIX} {`,
      `${PREFIX}  "error": "invalid_dpop_proof",`,
      `${PREFIX}  "error_description": "The DPoP proof JWT header is missing."`,
      `${PREFIX} }`,
    ]);

    const result = await parseLogFile(filePath);

    expect(result.endpoints).toHaveLength(1);
    expect(result.endpoints[0].pattern).toBe('/oauth2/v1/token');
    expect(result.endpoints[0].label).toBe('Token Endpoint');

    const detail = result.errorDetails.find(e => e.httpStatus === 400);
    expect(detail?.endpoint).toBe('/oauth2/v1/token');
    expect(detail?.label).toBe('Token Endpoint');
  });
});

describe('parseLogFile — rate limit bucket keying', () => {
  it('keeps GET and POST limits for the same path in separate buckets', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/api/v1/apps/0oa1b2c3d4e5f6g7h8i9/users?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 600`,
      `${PREFIX} X-Rate-Limit-Remaining: 599`,
      `${PREFIX} performing request: method=POST url=https://acme.okta.com/api/v1/apps/0oa1b2c3d4e5f6g7h8i9/users`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 100`,
      `${PREFIX} X-Rate-Limit-Remaining: 12`,
    ]);

    const result = await parseLogFile(filePath);

    const rows = result.endpoints.filter(e => e.pattern === '/api/v1/apps/{id}/users');
    expect(rows).toHaveLength(2);

    const get = rows.find(r => r.method === 'GET');
    const post = rows.find(r => r.method === 'POST');
    expect(get?.minRateLimit).toBe(600);
    expect(post?.minRateLimit).toBe(100);
    expect(get?.lowestRemaining).toBe(599);
    expect(post?.lowestRemaining).toBe(12);
  });

  it('captures calls whose URL is quoted because the query string contains %22 or &', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url="https://acme.okta.com/api/v1/apps?filter=status+eq+%22ACTIVE%22&limit=1&q=TF+Test+App+%232"`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 600`,
      `${PREFIX} X-Rate-Limit-Remaining: 599`,
    ]);

    const result = await parseLogFile(filePath);

    const row = result.endpoints.find(e => e.pattern === '/api/v1/apps' && e.method === 'GET');
    expect(row?.totalCalls).toBe(1);
    expect(row?.minRateLimit).toBe(600);
  });

  it('attributes 429s to the method that was rate limited', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/api/v1/users?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} performing request: method=POST url=https://acme.okta.com/api/v1/users`,
      `${PREFIX} HTTP/2.0 429 Too Many Requests`,
    ]);

    const result = await parseLogFile(filePath);

    const get = result.endpoints.find(e => e.pattern === '/api/v1/users' && e.method === 'GET');
    const post = result.endpoints.find(e => e.pattern === '/api/v1/users' && e.method === 'POST');
    expect(get?.rateLimited).toBe(0);
    expect(post?.rateLimited).toBe(1);
    expect(result.rateLimited).toBe(1);
  });

  it('treats DELETE as its own bucket rather than folding it into reads', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=DELETE url=https://acme.okta.com/api/v1/groups/00g1b2c3d4e5f6g7h8i9`,
      `${PREFIX} HTTP/2.0 204 No Content`,
      `${PREFIX} X-Rate-Limit-Limit: 60`,
    ]);

    const result = await parseLogFile(filePath);

    const row = result.endpoints.find(e => e.pattern === '/api/v1/groups/{id}');
    expect(row?.method).toBe('DELETE');
    expect(row?.minRateLimit).toBe(60);
  });

  it('defaults to GET when the log line omits method=', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: url=https://acme.okta.com/api/v1/users?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 600`,
    ]);

    const result = await parseLogFile(filePath);

    expect(result.endpoints).toHaveLength(1);
    expect(result.endpoints[0].method).toBe('GET');
    expect(result.endpoints[0].minRateLimit).toBe(600);
  });

  it('names the method in the busiest endpoint issue, since counts are now per bucket', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/api/v1/users?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/api/v1/users?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} performing request: method=POST url=https://acme.okta.com/api/v1/users`,
      `${PREFIX} HTTP/2.0 201 Created`,
    ]);

    const result = await parseLogFile(filePath);

    const busiest = result.issues.find(i => i.title.startsWith('Busiest endpoint'));
    expect(busiest).toBeDefined();
    // 2 GETs beat 1 POST; without the method the "2 calls" reads as the whole path
    expect(busiest?.title).toContain('GET');
    expect(busiest?.detail).toContain('2 GET calls');
  });
});

describe('parseLogFile — Okta for AI Agents V2 API and unrecognised paths', () => {
  it('normalizes /workload-principals/api/v2/ai-agents pages into one AI Agents bucket', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/workload-principals/api/v2/ai-agents?limit=200`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 600`,
      `${PREFIX} performing request: method=GET url="https://acme.okta.com/workload-principals/api/v2/ai-agents?after=wlp1a2b3c4d5e6f7g8h9&limit=200"`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} X-Rate-Limit-Limit: 600`,
      `${PREFIX} performing request: method=GET url=https://acme.okta.com/workload-principals/api/v2/ai-agents/wlp1a2b3c4d5e6f7g8h9`,
      `${PREFIX} HTTP/2.0 200 OK`,
    ]);

    const result = await parseLogFile(filePath);

    const list = result.endpoints.find(e => e.pattern === '/workload-principals/api/v2/ai-agents');
    expect(list?.totalCalls).toBe(2);
    expect(list?.label).toBe('AI Agents');
    const single = result.endpoints.find(e => e.pattern === '/workload-principals/api/v2/ai-agents/{id}');
    expect(single?.label).toBe('AI Agent (single)');
    expect(result.endpoints).toHaveLength(2);
  });

  it('does not file an org host starting with "org" under Org Settings', async () => {
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url=https://org-acme.okta.com/workload-principals/api/v2/ai-agents?after=x`,
      `${PREFIX} HTTP/2.0 200 OK`,
      `${PREFIX} performing request: method=GET url=https://orgacme.okta.com/idp/myaccount`,
      `${PREFIX} HTTP/2.0 200 OK`,
    ]);

    const result = await parseLogFile(filePath);

    expect(result.endpoints.map(e => e.label).sort()).toEqual(['/idp/myaccount', 'AI Agents']);
  });

  it('strips the host and query from unrecognised paths so neither reaches the AI prompt', async () => {
    // okta-emea.com hosts are not matched by the redaction org_url pattern, so the
    // parser itself must not carry the host into pattern or label.
    const filePath = writeLog([
      `${PREFIX} performing request: method=GET url="https://acme.okta-emea.com/idp/myaccount/emails?q=jane&expand=x"`,
      `${PREFIX} HTTP/2.0 404 Not Found`,
    ]);

    const result = await parseLogFile(filePath);

    const json = JSON.stringify(result);
    expect(json).not.toContain('acme.okta-emea.com');
    expect(json).not.toContain('q=jane');
    expect(result.endpoints[0].pattern).toBe('/idp/myaccount/emails');
  });
});
