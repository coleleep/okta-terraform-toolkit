# OTTO — Features & Architecture

## Features

### Rate Limit Probing

OTTO tests 50+ Okta API endpoints (including sub-resource paths) and classifies each by remaining capacity. Results drive concrete, actionable provider configuration recommendations:

- `max_retries`, `backoff`, `min_wait_seconds`, `max_wait_seconds`
- `request_timeout`, `max_api_capacity`, `parallelism`
- Prevention options (`skip_app_users`, `include_user_roles`, etc.)

**Volume-aware recommendations:** Configuration for 100 users differs substantially from 10,000. OTTO adjusts suggestions based on your workload scale.

**Deep probe capability:** Tests not just primary endpoints but also sub-resource paths (e.g., users → user roles, app → app users) to catch hidden bottlenecks.

**Limits without an org connection:** A live probe is one source of rate limits, not the only one. Limits can also be entered by hand, extracted from pasted `x-rate-limit-*` response headers, derived from the headers in a customer's `TF_LOG`, or filled from a captured standard-org baseline — so rate limit analysis works on cases where the customer won't share credentials. Every limit carries its provenance — `Probed`, `Manual`, `Log`, or `Default` — and it's shown on every row, so an estimate is never mistaken for a measurement in a rate limit increase request. Manually entered limits are held in memory only and are cleared when OTTO closes or via **Start Over**.

→ [How to use: Rate Limit Probing](USAGE.md#rate-limit-probing)

### Cross-Org Sync

Replicate Terraform-managed Okta configurations between orgs (e.g., dev → staging → prod, org migration, environment parity).

**Two input modes:**

- **Live Org Connection** — connect directly to a source org via API token. OTTO discovers resources from the source API, compares against the target, and shows a field-by-field attribute diff.
- **File Upload** — upload `.tf` and `.tfstate` files from a source org for offline comparison.

**Pipeline:**

1. **Discover** — connects to source org (live API or file upload) and enumerates all managed resources
2. **Match & Diff** — matches resources by name against the target org, then fetches field-level attribute differences
3. **Convert** — AI-powered or deterministic ID substitution with import block generation
4. **Apply** — export ready-to-apply config or run `terraform init/plan/apply` directly in-app

**Capabilities:**

- 30+ Okta resource types supported
- 3-level hierarchy resolution (auth server → policy → rule) with correct composite import IDs
- Field-level attribute diff view with filtering (changed/missing/same)
- Selective sync — choose individual resources to include
- Bi-directional comparison (swap source/target with one click)
- Deterministic convert mode (no AI key required) with automatic camelCase → snake_case field mapping
- In-app Terraform runner with live output streaming
- Rollback support — saves tfstate bundle, generates destroy config to undo a sync
- Provider version management — download, cache, and pin specific Okta provider versions
- System zone and computed field exclusion to prevent apply errors

→ [How to use: Cross-Org Sync](USAGE.md#cross-org-sync)

### Target Runtime Planner

Specify a desired Terraform run duration (e.g., 30 minutes) and OTTO identifies which endpoints are bottlenecks, whether the target is achievable, and what limit increases would be needed.

Works from any rate limit source, including a `TF_LOG` upload with no org connection — add Custom Workloads for the expected resource counts (Count & Optimize is the connected-org shortcut, not a requirement). Log-derived limits are matched to the workload by rate limit bucket, and where a log carried both a read and a write for one bucket the planner uses the tighter limit so a bottleneck is never understated.

Coverage is reported alongside the verdict: how many rate limit buckets had measured limits, how many fell back to published defaults, and which had no data at all. A bucket with no limit is never assigned an assumed value — an achievable verdict built on partial data is labelled as provisional, because these figures are used to justify rate limit increase requests.

→ [How to use: Target Runtime Planner](USAGE.md#target-runtime-planner)

### Debug & Log Analysis

Comprehensive diagnostic tools for troubleshooting Terraform runs:

- **TF_LOG parsing** — extracts per-endpoint request stats, rate-limit hits, and error breakdowns from `TF_LOG=DEBUG` output, tracked per HTTP method so a path's read and write rate limit buckets are reported separately
- **Automatic PII redaction** — the parsed analysis is scrubbed before it is shown on screen or sent to the AI: org URLs, emails, Okta IDs, tokens, and secrets embedded in endpoint paths and error bodies are tokenised. When OTTO runs `terraform` in-app, the raw `terraform-debug.log` it produces is scrubbed in place after the run so no plaintext token or PII persists on disk
- **Validation error detection** — identifies provider/schema mismatches even when no HTTP requests were made
- **OAuth2/DPoP failure detection** — reads the `error`/`error_description` body format used by the token endpoint and flags `invalid_dpop_proof` as critical, since a failed token request blocks the entire run
- **AI-powered root cause analysis** — explains failures with actionable config fix recommendations, using org-specific rate limits from the log's `X-Rate-Limit-Limit` headers when present (falls back to probe data or documented defaults)
- **Okta API error decoder** — translates native Okta API errors into remediation suggestions
- **Request profiling** — visualizes which endpoints consumed the most time and capacity

→ [How to use: Debug & Log Analysis](USAGE.md#debug--log-analysis)

### Code Generation

Produces production-ready Terraform files with best-practice configurations:

- **`provider.tf`** — optimized provider block with computed rate limit settings, authentication method selection (token/OAuth), and performance tuning parameters
- **`versions.tf`** — required provider version constraints with minimum and recommended versions
- **`variables.tf`** — input variables for authentication (API token or OAuth client credentials) with secure defaults
- **Import blocks** — pre-generated import statements for state migration with correct hierarchical IDs
- **Type-aware field mapping** — automatic camelCase → snake_case conversion with schema validation

→ [How to use: Code Generation](USAGE.md#code-generation)

### Terraform Validator

Upload `.tf`, `.tfstate`, or `.tfvars` files and validate them for correctness and optimization opportunities before applying.

- **Automatic PII masking** — detects and masks hardcoded secrets (API keys, tokens, certificates) before any content is sent to the AI; a summary lists every masked value and the file it came from
- **AI analysis** — findings returned and grouped by severity: errors, warnings, and suggestions
- **Secret promotion on export** — masked values are extracted to `variables.tf` + `terraform.tfvars` automatically when you export the validated files
- **Session lifecycle** — sessions expire after 15 minutes of inactivity with no data retained

→ [How to use: Terraform Validator](USAGE.md#terraform-validator)

## Supported Provider Versions

6.6.1 through 8.2.0 (8.2.0 is the default). Version-specific resource additions and attribute changes are tracked automatically. Provider v7.0.0 and v8.0.0 include breaking changes (see below) — OTTO's Validate and Sync tabs surface migration hints for affected attributes automatically.

Generated HCL templates are version-exact: each template renders only for the provider versions where its resources exist, so switching the selected version to repro a customer's setup shows only HCL valid for that version (for example, `data "okta_device_assurance_policy"` appears for 6.6.1–7.1.0 and the per-platform `okta_policy_device_assurance_*` example from 8.0.0).

**v8.2.0 changes** (no breaking changes; schema is purely additive, 28 new resources and 62 new data sources):

- New **Okta for AI Agents** resource category (`okta_ai_agent`, `okta_mcp_server`, `okta_agent_gateway`, `okta_connection`, credentials resources and more): counted and rate-limit probed against the AI Agents V2 API, with scope and admin role recommendations (see Resource Coverage). No HCL templates yet.
- HCL templates (version-gated to 8.2.0+) for `okta_behavior_new_asn`, the org-wide Attack Protection settings (`okta_attack_protection_authenticator_settings`, `okta_user_lockout_settings`, `okta_breached_credential_protection`), `okta_first_party_app_settings`, `okta_app_interclient_trust`, and `okta_certificate_authority_mapping`.
- New provider argument `app_read_batching` (default `false`) batches app assignment and push-group reads for configs with many groups per app.
- Fixes the AI solution builder can cite: `okta_authenticator` unmodeled `settings` keys no longer reset on update, parallel `*_schema_property` writes are serialized, and `okta_idp_oidc` no longer panics at plan time when `slo_url` or `participate_slo` is unknown.

**v8.1.0 changes** (no breaking changes, no new resources):

- `okta_campaign` (resource and data source): reading a campaign in a Campaign Staging state (`STAGING_*`) no longer fails. On v8.0.0 and earlier this broke plan and apply in orgs with Campaign Staging enabled. OTTO's AI solution builder knows about it, so it recommends upgrading to 8.1.0 for those orgs.

**v8.0.0 breaking changes:**

- `okta_policy_device_assurance_android` / `_chromeos` / `_ios` / `_macos` / `_windows`: `platform` is now required; `os_version`, `disk_encryption_type` and `screenlock_type` (renamed `screen_lock_type`) are now blocks; flat `tpsp_*` attributes move under `third_party_signal_providers { dtc { ... } }`
- `okta_device_assurance_policy` data source removed — use the per-platform `okta_policy_device_assurance_*` data sources
- `okta_policy_rule_profile_enrollment`: settings move under `actions { profile_enrollment { ... } }`, `type` is required, no provider-side defaults, and `terraform destroy` now **deletes** the rule in Okta (use `terraform state rm` to stop managing it)
- These are reshapes, not renames, so OTTO flags them with migration guidance rather than rewriting them

**v8.0.0 changes:**

- New: `okta_authenticator_tac`, typed `okta_behavior_anomalous_device` / `_ip` / `_location` / `okta_behavior_velocity`, `okta_collection` / `okta_collections_resource` / `okta_collections_assignment`, `okta_device_posture_check`, `okta_org` data source
- Deprecated: `okta_behavior` (use the typed behavior resources; state is not migrated)
- `okta_app_oauth`: inline `jwks` keys gain `use` and keep it across applies; `type` is optional when `preconfigured_app` is set
- `okta_app_saml`: `saml_assertion_lifetime_seconds`; `okta_policy_password(_default)`: `password_max_consecutive_repeating_characters`, `password_oel_statement`
- Fixes: DPoP / `private_key_jwt` applies under load no longer fail with `empty access token` or DPoP proof reuse; delete treats 404 as success for `okta_group`, `okta_app_group_assignment`, `okta_app_user`; `okta_post_auth_session_policy_rule` priority no longer drifts

**v7.1.0 changes** (no breaking changes):

- New resource `okta_request_conditions`: manages all request conditions of a resource in one block, applied in priority order
- `okta_policy_rule_signon` / `okta_policy_rule_mfa`: default rules can now be imported and updated; new read-only `system` attribute
- `okta_request_condition`: reordering `ids` no longer causes an inconsistent-result error
- `okta_app_oauth`: new optional `dpop_bound_access_tokens` attribute (in the schema, not the provider CHANGELOG)
- `okta_group_memberships`: update errors are no longer silently swallowed (in the provider commits, not the CHANGELOG)

**v7.0.0 breaking changes:**

- `okta_threat_insight_settings`: `network_excludes` renamed to `exclude_zones`
- `okta_role_subscription`: `role_type` renamed to `role_ref` (resource and data source)
- `okta_role_subscription`: `status` became a computed (read-only) attribute on the resource — no longer settable in config
- `okta_role_subscription` data source: `notification_type` became computed (read-only); `id` became required
- `okta_template_sms`: `translations` changed from a repeated `{language, template}` block to a single `map(string)` attribute (manual migration required)

## Architecture

```
src/
├── main/               # Electron main process & API layer
│   ├── api/
│   │   ├── auth.ts              # Target org connection & credential management
│   │   ├── source-auth.ts       # Source org connection for cross-org sync
│   │   ├── probe.ts             # Rate limit probing (primary endpoints)
│   │   ├── deep-probe.ts        # Sub-resource endpoint probing
│   │   ├── analyzer.ts          # Rate limit analysis & recommendations
│   │   ├── resource-counter.ts  # Okta API resource inventory
│   │   ├── target-analyzer.ts   # Target org capacity analysis
│   │   ├── sync.ts              # Resource discovery, matching, diffing
│   │   ├── sync-convert.ts      # Deterministic HCL conversion
│   │   ├── claude.ts            # AI-powered conversion & analysis (Claude via LiteLLM)
│   │   ├── terraform.ts         # In-app terraform runner with live output
│   │   ├── rollback.ts          # Tfstate rollback bundle management
│   │   ├── okta-provider-manager.ts  # Provider version download & mirror
│   │   ├── log-parser.ts        # TF_LOG debug file parser & interpreter
│   │   ├── redact.ts            # Lightweight regex-based redaction (used by buildWorkload, decodeError, generateSolution)
│   │   ├── redact-vault.ts      # Stronger tokenizing redaction engine (vaultProject) — used by the Validate tab, TF_LOG analysis (on-screen + AI), and the on-disk terraform-debug.log scrub
│   │   ├── validator.ts         # Terraform file validation, PII masking, and export with secret promotion
│   │   └── write-probe-test.ts  # Test fixture generation
│   ├── logger.ts       # Structured audit logging with rotation
│   ├── ipc-handlers.ts # IPC command registry (50+ handlers)
│   └── index.ts        # Electron app initialization
├── renderer/           # React UI (Electron renderer process)
│   ├── pages/
│   │   └── DashboardPage.tsx  # Main application view with tabbed sections
│   ├── components/
│   │   ├── ConnectOrgModal.tsx       # Org connection dialog
│   │   ├── ManualLimitsModal.tsx     # Enter rate limits by hand or paste response headers
│   │   ├── ClearSourcesButton.tsx    # Start Over — drops the case and everything derived from it
│   │   ├── BaselineControls.tsx      # Capture a standard-org baseline, or use the bundled one
│   │   ├── ProbeProgress.tsx         # Rate limit probe UI with live progress
│   │   ├── RateLimitTable.tsx        # Endpoint capacity visualization
│   │   ├── ProviderBlock.tsx         # Generated provider.tf preview
│   │   ├── SyncSection.tsx           # Cross-org sync pipeline UI
│   │   ├── ResourceSelector.tsx      # Resource type & instance selection
│   │   ├── ResourceLookup.tsx        # Search & filter for resources
│   │   ├── DiffView.tsx              # Field-level attribute comparison
│   │   ├── LogAnalyzer.tsx           # TF_LOG upload & analysis
│   │   ├── ErrorDecoder.tsx          # Okta error explanation UI
│   │   ├── DebugSection.tsx          # Internal diagnostics & logs
│   │   ├── ConfigComparison.tsx      # Provider config side-by-side view
│   │   ├── TargetRuntime.tsx         # Runtime estimation UI
│   │   ├── SolutionBuilder.tsx       # AI-powered config recommendations
│   │   ├── AuthRecommendations.tsx   # Auth strategy selection
│   │   ├── BestPractices.tsx         # Best practice guidelines
│   │   ├── ResourceLimitations.tsx   # Resource import/destroy/OIE limitations reference
│   │   ├── LearnSection.tsx          # Learn tab container (Best Practices + Resource Limitations)
│   │   ├── ValidatorSection.tsx      # Terraform Validator tab (upload, mask preview, analysis, export)
│   │   ├── SettingsModal.tsx         # App preferences & AI config
│   │   ├── ContextualTip.tsx         # Inline help tooltips
│   │   ├── CustomWorkload.tsx        # User workload input
│   │   └── PlanSection.tsx           # Terraform plan staging
│   ├── pages/          # Main dashboard page
│   └── hooks/
│       └── useStore.ts # Zustand state management
├── shared/             # Types, constants, & utilities
│   ├── terraform-gen.ts   # HCL generation with type-aware field mapping
│   ├── resource-dictionary.ts  # 30+ Okta resource type definitions, and each one's rate limit bucket
│   ├── limit-sources.ts   # Rate limit provenance: merge precedence, header parsing, baselines, case reset
│   ├── rate-limit-baselines.json  # Standard-org limit defaults, captured (not published by Okta)
│   ├── types.ts        # Shared TypeScript interfaces
│   ├── versions.ts     # Provider version metadata
│   ├── scopes.ts       # OAuth scope definitions
│   └── constants.ts    # Configuration constants and probe endpoint definitions
├── preload.ts          # Secure IPC bridge with whitelisted commands
└── __tests__/          # Jest unit tests (node environment — no jsdom, so no component tests)
    ├── claude-config.test.ts       # AI config management
    ├── claude-model-fallback.test.ts  # Model discovery and fallback
    ├── provider-v6.*.test.ts       # Version-specific provider tests
    └── redact.test.ts              # Sensitive data redaction
scripts/
└── capture-rate-limits.js  # Standalone rate limit capture for building a baseline
test-data/              # Reusable Terraform fixtures
├── sync-priority/      # Policy rule priority ordering test
└── sync-comprehensive/ # Groups, apps, auth servers test
```

**Stack:** Electron 33 · React 18 · TypeScript 5.6 · Tailwind CSS 3 · Zustand 4 · Webpack 5 · Jest · Anthropic Claude (Sonnet)

## Authentication

OTTO requires an Okta API token with Super Admin permissions. Some endpoints used for rate limit probing and resource discovery are not accessible via OAuth client credentials, so an API token is the only supported auth method.

**Important:** For accurate probing and configuration recommendations, the API token must be set to **100% rate limit capacity**. By default, Okta may throttle individual tokens below the org-wide limit. See [API Token Rate Limit Violation](https://support.okta.com/help/s/article/API-Token-Rate-Limit-Violation?language=en_US) for instructions on adjusting this setting.

## AI Features

OTTO uses Claude Sonnet (via OCM-managed LiteLLM) to power advanced troubleshooting and configuration workflows:

- **Workload description** — describe your Terraform use case in plain English and get parsed resource selections with recommendations
- **Config conversion** — regenerate HCL for a different org with correct IDs, handling complex cross-org ID mappings
- **Log interpretation** — explain what went wrong in a failed Terraform run with step-by-step remediation
- **Error decoding** — translate Okta API errors into actionable fixes and configuration adjustments
- **Custom recommendations** — analyze your probing results and suggest volume-specific optimization strategies

### Model fallback

All AI calls go through `createMessage()` in `src/main/api/claude.ts`. It asks the gateway which models your key can use (`/v1/models`, cached 15 minutes), then tries the ones in `MODEL_CHAIN` in preference order (`claude-sonnet-5-5` → `claude-sonnet-5` → `claude-sonnet-4-6` → `claude-haiku-4-5`). If none of those are offered, it uses the newest other `claude-sonnet-*` the gateway lists, so a retired model doesn't break AI. If the lookup itself fails, it tries `MODEL_CHAIN` blindly. A model rejected as unavailable (403 `team_model_access_denied`, or 404) moves on to the next candidate; other errors (auth, rate limit) are not retried. Different LiteLLM gateways expose different model lists, which is why this is dynamic.

### Setup

OTTO uses an OCM-managed LiteLLM key by default — no manual API key setup required.

1. Run `ocm auth litellm` in your terminal to authenticate with OCM
2. Open OTTO and click **Reload** on the AI Configuration card — it should show green (key auto-detected)
3. Tokens refresh automatically; if OTTO shows red, re-run `ocm auth litellm`

#### Advanced: Static API Key Override

If you need to point OTTO at a different endpoint or use a custom API key (e.g., for testing or air-gapped environments):

1. On the **Connect** page, expand **Advanced settings** under AI Configuration
2. Enter a static API key and optional custom endpoint URL
3. Click **Save static override** — this takes precedence over OCM until you click **Use OCM key**

**Note:** Using a static key bypasses OCM token refresh. Monitor key expiration manually.

→ [How to use: AI Features](USAGE.md#ai-features)

## Resource Coverage

30+ Okta resource categories including:

- Users, Groups, Applications (with assignments)
- Auth Servers (policies, scopes, claims, rules)
- Policies (sign-on, password, MFA, enrollment, IdP discovery)
- Network Zones, Trusted Origins, Domains
- Identity Providers, Identity Sources, Authenticators
- Event Hooks, Inline Hooks, Log Streams
- Custom Roles, Profile Mappings, Brands
- Governance (campaigns, entitlements, labels, resource owners, access requests)
- Identity Sources, Authenticators (including WebAuthn custom AAGUID management)
- Okta for AI Agents (AI agents, credentials, providers, MCP servers, API servers, A2A servers, Agent Gateways, connections, delegation links)

Every resource in the newest supported provider version is mapped to a category (`resource-dictionary-parity.test.ts` enforces it), so search, the AI solution builder and rate-limit buckets cover the whole provider. HCL templates cover a subset.

**Okta for AI Agents scopes and roles.** Per Okta's [Terraform O4AA guide](https://developer.okta.com/docs/guides/terraform-o4aa-resources/main/), OTTO recommends `okta.aiAgents.*` plus the resource-server families (`okta.resourceServers.mcpServers.*`, `.apiServers.*`, `.clientAuthSettings.*`, `.virtualMcpServers.*`) and `okta.authorizationServers.read`. Admin role:

| Selection | Recommended role |
|---|---|
| AI Agents only, import / create / update | AI Agent Admin |
| AI Agents with any other category | Super Admin (or AI Agent Admin alongside the other role, when that role is below Super Admin) |
| AI Agents, full lifecycle | Super Admin — `terraform destroy` deactivates the agent first, and Okta documents deactivation as Super Admin |

OTTO also notes that binding an agent to an existing app needs `okta.apps.manage` and Application Admin, and that manually added MCP servers may need Super Admin. Custom roles aren't recommended because Okta doesn't document the permission keys.

## Testing

The `test-data/` folder contains reusable Terraform fixtures for validating the cross-org sync feature. Each test scenario includes:

- **`main.tf`** — source org Terraform configuration with realistic resource relationships
- **`source.tfstate`** — synthetic state file with fake Okta IDs matching the config

**Test Scenarios:**

| Scenario | Focus | Coverage |
|----------|-------|----------|
| `sync-priority` | Policy rule priority ordering and dependency chains | `okta_app_*` resources, policy rule sequencing, `depends_on` generation |
| `sync-comprehensive` | Full cross-org sync with complex hierarchies | Users, groups, memberships, applications, assignments, trusted origins, auth server scopes/claims, policies, IdP discovery |

**Running Tests:**

```bash
npm test                           # Run all Jest unit tests
npm test -- claude-config         # Test AI config management
npm test -- provider-v6.12.0      # Test version-specific provider handling
```

Test fixtures are useful for:
- Validating sync logic against realistic Okta configurations
- Testing ID substitution across different resource types
- Verifying import block generation with correct hierarchies
- Reproducing edge cases in controlled environments

## Logging & Audit

OTTO maintains comprehensive structured logs for debugging and compliance:

- **Debug mode** — configurable logging levels (debug, info, warn, error) accessible from UI Settings
- **Audit logging** — structured logs for all auth, sync, and Terraform operations
- **Log rotation** — automatic log archival to prevent unbounded disk usage
- **Redaction** — automatic masking of sensitive data (API tokens, org URLs, resource IDs) in exported logs
- **Internal diagnostics** — Debug Section in UI provides real-time log inspection and filtering
- **Request tracing** — correlates API calls, Terraform operations, and UI interactions

## Best Practices & Security

### Rate Limit Token Configuration

For accurate probing and recommendations, ensure your API token has **100% rate limit capacity**:

1. Log in as an Okta Super Admin
2. Navigate to **API** → **Tokens**
3. Select your token and verify **Rate Limit Capacity** is set to 100%
4. By default, Okta may throttle tokens to a percentage of the org limit

See [API Token Rate Limit Violation](https://support.okta.com/help/s/article/API-Token-Rate-Limit-Violation?language=en_US) for detailed instructions.

### Cross-Org Sync Safety

- **Dry-run mode** — always review generated HCL and the Terraform plan before applying
- **Selective sync** — choose individual resources to include; don't blindly sync everything
- **Rollback bundle** — OTTO automatically saves a tfstate rollback bundle before each apply; use it to undo if needed
- **ID validation** — OTTO validates ID substitutions; check generated import blocks for correctness
- **Test first** — validate in a dev org before syncing to staging or production

### Provider Version Management

- OTTO pins provider versions in `versions.tf` to ensure reproducible Terraform runs
- Version-specific resource additions and attributes are tracked automatically
- Upgrade provider versions incrementally and test thoroughly before production deployments

### Sensitive Data Handling

- API tokens, OAuth secrets, and org URLs are never persisted in plaintext — the `terraform-debug.log` an in-app run produces is scrubbed in place immediately after the run
- Parsed `TF_LOG` analysis is redacted before it is displayed on screen or sent to the AI
- All sensitive data is automatically redacted in exported diagnostics
- Use OS-level credential managers (macOS Keychain, Windows Credential Manager) for long-term token storage
- OTTO stores credentials in memory only; restart the app to clear session data
