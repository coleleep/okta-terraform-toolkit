export const SUPPORTED_VERSIONS = ['6.6.1', '6.7.0', '6.8.0', '6.9.0', '6.10.0', '6.11.0', '6.12.0', '6.13.0', '6.14.0', '6.15.0', '7.0.0', '7.1.0', '8.0.0'] as const;
export type ProviderVersion = (typeof SUPPORTED_VERSIONS)[number];
export const DEFAULT_VERSION: ProviderVersion = '8.0.0';

/**
 * Compare two semver strings. Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] || 0;
    const vb = pb[i] || 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

/**
 * Check if a feature introduced in `sinceVersion` is available in `selectedVersion`.
 */
export function isAvailableIn(sinceVersion: string, selectedVersion: string): boolean {
  return compareVersions(selectedVersion, sinceVersion) >= 0;
}

/**
 * Get the Terraform version constraint for a provider version.
 * e.g., '6.8.0' → '~> 6.8', '6.6.1' → '~> 6.6'
 */
export function getVersionConstraint(version: string): string {
  const parts = version.split('.');
  return `~> ${parts[0]}.${parts[1]}.0`;
}

/**
 * Version-specific resource config additions (HCL templates).
 * These get appended to the base RESOURCE_CONFIGS for the relevant resource type
 * when the selected version is >= the version they were introduced in.
 * Set `until` for a template whose resource was removed or superseded: it is
 * shown only for selected versions below `until`, so each version renders HCL
 * that is valid for that version.
 */
export interface VersionAddition {
  type: string;
  config: string;
  until?: ProviderVersion;
}

export const VERSION_RESOURCE_ADDITIONS: Record<ProviderVersion, VersionAddition[]> = {
  '6.6.1': [
    {
      type: 'devices',
      until: '8.0.0',
      config: `
# data "okta_device_assurance_policy" "example" {
#   name = "Any"
# }
`,
    },
    {
      type: 'behaviors',
      until: '8.0.0',
      config: `
# resource "okta_behavior" "new_device" {
#   name           = "New Device Behavior"
#   type           = "ANOMALOUS_DEVICE"
#   number_of_authentications = 0
#   location_granularity_type = "LAT_LONG"
#   radius_from_location      = 20
#   status         = "ACTIVE"
# }
`,
    },
    {
      type: 'identitySources',
      until: '6.11.0',
      config: `
# Identity sources require provider v6.11.0+. Select v6.11.0 or later for examples.
`,
    },
  ],

  '6.7.0': [
    {
      type: 'users',
      config: `
# User risk level (v6.7.0+)
# resource "okta_user_risk" "example" {
#   user_id    = okta_user.example.id
#   risk_level = "LOW"  # HIGH, LOW, or NONE
# }
`,
    },
    {
      type: 'policies',
      config: `
# Post-auth session policy (v6.7.0+ / Identity Threat Protection)
# resource "okta_post_auth_session_policy" "example" {
#   name        = "Post-Auth Session Policy"
#   description = "Continuous access evaluation"
#   status      = "ACTIVE"
# }
#
# resource "okta_post_auth_session_policy_rule" "example" {
#   name      = "Evaluate risk continuously"
#   policy_id = okta_post_auth_session_policy.example.id
#   status    = "ACTIVE"
# }
`,
    },
    {
      type: 'applications',
      config: `
# Preconfigured app from Okta catalog (v6.7.0+)
# resource "okta_app_oauth" "preconfigured" {
#   label             = "Slack"
#   preconfigured_app = "slack"  # Use Okta catalog name
#   grant_types       = ["authorization_code"]
#   redirect_uris     = ["https://slack.com/callback"]
# }

# SWA app with app_settings_json (v6.7.0+)
# resource "okta_app_swa" "example" {
#   label            = "Custom SWA App"
#   button_field     = "btn-login"
#   password_field   = "txtbox-password"
#   username_field   = "txtbox-username"
#   url              = "https://app.example.com/login"
#   app_settings_json = jsonencode({
#     setting_key = "setting_value"
#   })
# }
`,
    },
    {
      type: 'networkZones',
      config: `
# Default blocklist zone can now be modified (v6.7.0+)
# Import with: terraform import okta_network_zone.blocklist <zone_id>
# The "system" attribute (computed) indicates system-managed zones.
`,
    },
  ],

  '6.8.0': [
    {
      type: 'policies',
      config: `
# Entity risk policy (v6.8.0+)
# resource "okta_entity_risk_policy" "example" {
#   name        = "Entity Risk Policy"
#   description = "Risk-based access decisions"
#   status      = "ACTIVE"
# }
#
# resource "okta_entity_risk_policy_rule" "example" {
#   name      = "High Risk Block"
#   policy_id = okta_entity_risk_policy.example.id
#   status    = "ACTIVE"
# }

# Session violation policy (v6.8.0+)
# resource "okta_session_violation_policy" "example" {
#   name        = "Session Violation Policy"
#   description = "Detect and respond to session violations"
#   status      = "ACTIVE"
# }
#
# resource "okta_session_violation_policy_rule" "example" {
#   name      = "Terminate on violation"
#   policy_id = okta_session_violation_policy.example.id
#   status    = "ACTIVE"
# }
`,
    },
    {
      type: 'groups',
      config: `
# Group owners (v6.8.0+)
# resource "okta_group_owners" "example" {
#   group_id = okta_group.example.id
#   type     = "USER"
#   id_of_group_owner = okta_user.admin.id
# }
`,
    },
    {
      type: 'authServers',
      config: `
# Org authorization server data source (v6.8.0+)
# data "okta_auth_server_default" "org" {}
`,
    },
  ],

  '6.9.0': [
    {
      type: 'applications',
      config: `
# skip_authentication_policy attribute (v6.9.0+)
# Allows skipping the authentication policy assignment for apps.
# Supported on okta_app_bookmark, okta_app_oauth, and okta_app_saml:
#
# resource "okta_app_oauth" "example" {
#   label                      = "My App"
#   type                       = "web"
#   skip_authentication_policy = true  # Skip auth policy assignment
#   # ...
# }
`,
    },
    {
      type: 'policies',
      config: `
# Dynamic IdP rules in IdP discovery policy (v6.9.0+)
# resource "okta_policy_rule_idp_discovery" "dynamic" {
#   policy_id = okta_policy_sign_on.example.id
#   name      = "Dynamic IdP Routing"
#   priority  = 1
#   # Dynamic IdP rules now supported for flexible routing
# }
`,
    },
  ],

  '6.10.0': [
    {
      type: 'policies',
      config: `
# Self-service password requirements (v6.10.0+)
# resource "okta_policy_rule_password" "example" {
#   policy_id = okta_policy_password.example.id
#   name      = "Password Rule"
#   status    = "ACTIVE"
#   self_service_password_requirements = jsonencode({
#     complexity = {
#       min_length = 12
#     }
#   })
# }
`,
    },
  ],

  '6.11.0': [
    {
      type: 'identitySources',
      config: `
# Identity source resources (v6.11.0+)
# resource "okta_identity_source_group" "example" {
#   identity_source_id = "<identity_source_id>"
#   external_id        = "<external_group_id>"
#   profile {
#     display_name = "Engineering"
#   }
# }
#
# resource "okta_identity_source_user" "example" {
#   identity_source_id = "<identity_source_id>"
#   id                 = "<external_user_id>"
#   profile {
#     user_name = "jdoe@example.com"
#     email     = "jdoe@example.com"
#   }
# }
#
# resource "okta_identity_source_import" "trigger" {
#   identity_source_id = "<identity_source_id>"
# }
#
# Data sources for identity source inspection:
# data "okta_identity_source_groups" "example" {
#   identity_source_id = "<identity_source_id>"
#   external_id        = "<external_group_id>"
# }
# data "okta_identity_source_users" "example" {
#   identity_source_id = "<identity_source_id>"
#   external_id        = "<external_user_id>"
# }
`,
    },
    {
      type: 'policies',
      config: `
# Breached password protection on password policy (v6.11.0+)
# resource "okta_policy_password" "example" {
#   name   = "Password Policy"
#   status = "ACTIVE"
#   breached_password_logout_enabled        = true  # terminate sessions immediately on breach
#   breached_password_expire_after_days     = 0      # 0 = immediate expiry; range 0–10
#   breached_password_delegated_workflow_id = ""     # optional: Okta Workflow ID to trigger
# }
`,
    },
    {
      type: 'authenticators',
      config: `
# WebAuthn authenticator with custom AAGUID groups (v6.11.0+)
# resource "okta_authenticator" "webauthn" {
#   key    = "webauthn"
#   name   = "WebAuthn"
#   status = "ACTIVE"
#   settings = jsonencode({
#     userVerification = "PREFERRED"
#     aaguidGroups     = [
#       {
#         name    = "YubiKey"
#         aaguids = ["fa2b99dc-9e39-4257-8f92-4a30d23c4118"]
#       }
#     ]
#   })
# }
#
# Manage individual AAGUID allowlist entries (v6.11.0+)
# resource "okta_authenticator_webauthn_custom_aaguid" "yubikey" {
#   authenticator_id = okta_authenticator.webauthn.id
#   aaguid           = "fa2b99dc-9e39-4257-8f92-4a30d23c4118"
#   name             = "YubiKey 5"
#   # Import: terraform import okta_authenticator_webauthn_custom_aaguid.yubikey <authenticator_id>/<aaguid>
# }
#
# Configure WebAuthn authenticator method settings (v6.11.0+)
# resource "okta_authenticator_method_webauthn" "example" {
#   authenticator_id = okta_authenticator.webauthn.id
#   status           = "ACTIVE"
#   # Import: terraform import okta_authenticator_method_webauthn.example <authenticator_id>
# }
`,
    },
    {
      type: 'applications',
      config: `
# Push group with AD destination support (v6.11.0+)
# resource "okta_push_group" "ad_example" {
#   app_id          = okta_app_auto_login.ad_app.id
#   group_id        = okta_group.example.id
#   group_push_rule = "SAME_NAME"
#   # AD apps can now be used as push destinations
# }

# App sign-on policy rule: keep me signed in (v6.11.0+)
# resource "okta_app_signon_policy_rule" "example" {
#   policy_id   = okta_app_signon_policy.example.id
#   name        = "Default Rule"
#   factor_mode = "1FA"
#   type        = "ASSURANCE"
#
#   keep_me_signed_in {
#     post_auth                  = "ALLOWED"   # ALLOWED or NOT_ALLOWED
#     post_auth_prompt_frequency = "P30D"       # ISO 8601 duration (e.g. P7D, P30D)
#   }
# }
`,
    },
  ],

  '6.12.0': [
    {
      type: 'applications',
      config: `
# CIBA backchannel authenticator support (v6.12.0+)
# resource "okta_app_oauth" "ciba_app" {
#   label                                 = "CIBA App"
#   type                                  = "service"
#   grant_types                           = ["urn:openid:params:grant-type:ciba"]
#   backchannel_custom_authenticator_id   = okta_authenticator.custom.id
# }

# Stay-signed-in option on app sign-on policy rules (v6.12.0+)
# resource "okta_app_signon_policy_rules" "example" {
#   policy_id = okta_app_signon_policy.example.id
#   name      = "Default Rule"
#
#   keep_me_signed_in {
#     post_auth                  = "ALLOWED"   # ALLOWED or NOT_ALLOWED
#     post_auth_prompt_frequency = "P30D"       # ISO 8601 duration (e.g. P7D, P30D)
#   }
# }
`,
    },
    {
      type: 'policies',
      config: `
# New data source: read existing app sign-on policy rule (v6.12.0+)
# data "okta_app_sign_on_policy_rule" "existing" {
#   policy_id = "<policy_id>"
#   id        = "<rule_id>"
# }

# New data source: read existing auth server policy rule (v6.12.0+)
# data "okta_authorization_servers_policies_rule" "existing" {
#   auth_server_id = "<auth_server_id>"
#   policy_id      = "<policy_id>"
#   id             = "<rule_id>"
# }
`,
    },
    {
      type: 'users',
      config: `
# New data source: list users assignable to a resource (v6.12.0+)
# data "okta_iam_assignees_user" "candidates" {
#   resource_id   = "<resource_id>"
#   resource_type = "APP"
# }
`,
    },
  ],

  '6.14.0': [],

  '6.13.0': [
    {
      type: 'customRoles',
      config: `
# IAM resource set data source (v6.13.0+)
# data "okta_iam_resource_set" "example" {
#   id = "<resource_set_id>"
# }
# # Use in resource set assignment:
# resource "okta_resource_set" "example" {
#   label       = "My Resource Set"
#   description = "Custom role scope"
#   resources   = ["https://<org>.okta.com/api/v1/apps"]
# }
`,
    },
    {
      type: 'governance',
      config: `
# Governance labels (v6.13.0+)
# resource "okta_label" "example" {
#   name = "My Label"
# }
#
# Assign owner to a governed resource:
# resource "okta_resource_owner" "example" {
#   resource_id   = "<resource_id>"
#   resource_type = "APP"
#   owner_id      = okta_user.admin.id
# }
#
# Data sources:
# data "okta_resource_label" "example" { resource_id = "<id>" }
# data "okta_iam_resource_set" "example" { id = "<id>" }
# data "okta_principal_entitlements" "example" { principal_id = "<id>" }
`,
    },
  ],
  '6.15.0': [],

  '7.0.0': [
    {
      type: 'users',
      config: `
# okta_user_subscription — manage a user's notification subscriptions (added in v7.0.0)
# notification_type and user_id are required; channels is optional; id and status are computed.
# resource "okta_user_subscription" "example" {
#   user_id           = okta_user.example.id
#   notification_type = "APP_ASSIGNMENT"
#   channels          = ["EMAIL"]
# }`,
    },
    {
      type: 'captchas',
      config: `
# okta_org_captcha — assign an org-wide CAPTCHA instance to specific pages (added in v7.0.0;
# already present in the live provider registry, newly tracked in OTTO starting v7.0.0)
# resource "okta_org_captcha" "example" {
#   captcha_id     = okta_captcha.example.id
#   enabled_pages  = ["SSR", "SIGN_IN"]
# }`,
    },
  ],

  '7.1.0': [
    {
      type: 'governance',
      config: `
# okta_request_conditions — manage a resource's request conditions in one block (added in v7.1.0)
# Applies conditions one at a time in priority order, so Okta's priorities match config
# (multiple okta_request_condition resources are created in parallel, making order nondeterministic).
# Conditions are matched by name; renaming one deletes and recreates it. Conditions not declared
# here are left untouched. Don't manage the same resource with both this and okta_request_condition.
# resource "okta_request_conditions" "example" {
#   resource_id = "<resource_id>"
#
#   condition {
#     name                 = "Engineering"
#     approval_sequence_id = "<approval_sequence_id>"
#     priority             = 0
#     status               = "ACTIVE"
#     access_scope_settings {
#       type = "RESOURCE_DEFAULT"
#     }
#     requester_settings {
#       type = "GROUPS"
#       ids {
#         id = okta_group.engineering.id
#       }
#     }
#   }
#
#   condition {
#     name                 = "Everyone else"
#     approval_sequence_id = "<approval_sequence_id>"
#     priority             = 1
#     status               = "ACTIVE"
#     access_scope_settings {
#       type = "RESOURCE_DEFAULT"
#     }
#     requester_settings {
#       type = "EVERYONE"
#     }
#   }
# }
#
# Migrating from okta_request_condition: keep condition names unchanged so they're adopted, not recreated.
# removed {
#   from = okta_request_condition.engineering
#   lifecycle { destroy = false }
# }
# import {
#   to = okta_request_conditions.example
#   id = "<resource_id>"
# }`,
    },
  ],

  '8.0.0': [],

};

/**
 * Version-specific attribute notes (for display in UI, not code generation).
 */
export const VERSION_ATTRIBUTE_NOTES: Record<ProviderVersion, string[]> = {
  '6.6.1': [],
  '6.7.0': [
    'okta_app_oauth: preconfigured_app attribute added',
    'okta_app_swa: app_settings_json attribute added',
    'okta_network_zone: default blocklist zone can now be modified',
  ],
  '6.8.0': [
    'okta_app_oauth: network attribute added',
    'okta_campaign: now supports update operations',
    'okta_app_signon_policy_rules: chains argument added',
  ],
  '6.9.0': [
    'okta_app_bookmark: skip_authentication_policy attribute added',
    'okta_app_oauth: skip_authentication_policy attribute added',
    'okta_app_saml: skip_authentication_policy attribute added',
    'okta_policy_rule_idp_discovery: dynamic IdP rules support added',
  ],
  '6.10.0': [
    'okta_policy_rule_password: self_service_password_requirements attribute added',
    'okta_app_signon_policy_rules: status=INACTIVE fix',
    'okta_request_condition: 409 conflict on update fix',
    'okta_request_condition: resource_id change now triggers replacement',
    'okta_app_signon_policy_rules: LINUX/OTHER os_expression consistency fix',
  ],
  '6.11.0': [
    'okta_policy_password: breached_password_logout_enabled, breached_password_expire_after_days, breached_password_delegated_workflow_id attributes added (breach detection)',
    'okta_authenticator: authenticator methods and WebAuthn custom AAGUID (aaguidGroups) support added',
    'okta_push_group: AD group push destination support added',
    'okta_app_signon_policy_rule: keep_me_signed_in block added (post_auth: ALLOWED|NOT_ALLOWED, post_auth_prompt_frequency: ISO 8601 duration)',
    'okta_policy_rule_signon: identity_provider argument changed to TypeSet (may require state migration)',
    'New resource: okta_authenticator_webauthn_custom_aaguid (WebAuthn custom AAGUID management)',
    'New resource: okta_authenticator_method_webauthn (WebAuthn authenticator method settings)',
    'New resources: identity source group, user, import, and group membership management (v6.11.0+)',
    'okta_user: computed timestamp fields added',
    'okta_profile_mapping: terraform import support added',
    'okta_network_zone: diff suppression added (reduces false plan diffs)',
  ],
  '6.12.0': [
    'okta_app_oauth: backchannel_custom_authenticator_id attribute added (CIBA support)',
    'okta_app_signon_policy_rules: keep_me_signed_in block added (post_auth: ALLOWED|NOT_ALLOWED, post_auth_prompt_frequency: ISO 8601 duration)',
    'New data source: okta_app_sign_on_policy_rule (read app sign-on policy rules)',
    'New data source: okta_authorization_servers_policies_rule (read auth server policy rules)',
    'New data source: okta_iam_assignees_user (list users assignable to a resource)',
    'Provider: 429 retries deferred to SDK for DPoP requests (improved rate-limit handling for DPoP-bound traffic)',
    'okta_idp_saml/social/oidc: nil pointer fix when accountLink.filter.groups is null',
    'okta_authenticator: WebAuthn update validation error fixed',
    'okta_policy_password: groups_included field is now respected',
    'okta_app_signon_policy_rules: now works in orgs without Risk Scoring enabled',
  ],

  '6.13.0': [
    'New resource: okta_label (governance label management)',
    'New resource: okta_resource_owner (assign owners to governed resources)',
    'New data source: okta_resource_label',
    'New data source: okta_iam_resource_set',
    'New data source: okta_resource_owners_catalog_resource',
    'New data source: okta_principal_entitlements',
    'New data source: okta_catalog_entry_default',
    'New data source: okta_catalog_entry_user_access_request_fields',
  ],
  '6.14.0': [
    'okta_app_signon_policy_rule: new attribute office365_client_include (set of string) — filters by Office 365 client type. Valid values: WEB, MODERN_AUTH, EXCHANGE_ACTIVE_SYNC, AAD_JOIN. Only meaningful when the policy is attached to an Office 365 app.',
    'New resources: okta_oauth2_v1_clients_role_* (13 resources) — assign standard and custom admin roles to OAuth 2.0 service apps (replaces manual role assignment for M2M clients)',
    'New resource: okta_org_captcha — configure CAPTCHA settings for the org',
  ],
  '6.15.0': [
    'Bug-fix release, no new resources or attributes. Two behavior fixes matter for generated HCL: okta_app_signon_policy_rules `chains` JSON no longer needs manually alphabetized keys in jsonencode() — the provider now normalizes key order during the plan phase (previously could cause "Provider produced inconsistent result after apply"). okta_admin_role_custom with okta.workflows.read/okta.workflows.invoke permissions no longer perpetually drifts on plan/apply (previously required an ignore_changes workaround due to API auto-expanding to extra *.flows.* permissions).',
  ],
  '7.0.0': [
    'BREAKING: okta_threat_insight_settings: network_excludes renamed to exclude_zones. Update existing configs.',
    'BREAKING: okta_role_subscription (resource): role_type renamed to role_ref. status is now computed (read-only) — it can no longer be set in config; remove it and manage subscription state via notification_type instead. New computed attribute: channels.',
    'BREAKING: okta_role_subscription (data source): role_type renamed to role_ref. notification_type is now a computed output — pass the notification type as id instead (id is now required). New computed attribute: channels.',
    'BREAKING: okta_template_sms: translations changed from a nested block (one block per language) to a single map(string) attribute (keys are ISO 639-1 language codes). Existing configs must replace the translations block with a map assignment. type and template are now optional (previously required). New attribute: name.',
    'okta_email_template_settings: recipients attribute is now optional (previously required).',
    'okta_threat_insight_settings: new computed attributes created, last_updated added.',
    'okta_template_sms: new computed attributes created, last_updated added.',
    'New resource: okta_user_subscription (manage a user\'s notification subscriptions)',
    'okta_org_captcha: not new to the provider (available since v6.14.0) — newly available in OTTO\'s v7.0.0 schema/template support.',
    'New data source: okta_threat_insight_settings',
    'New data source: okta_user_subscription (read a user\'s notification subscription)',
    'okta_role_subscription (data source): new computed attribute channels added.',
    'New data source: okta_trusted_origin',
    'New data source: okta_captcha',
  ],
  '7.1.0': [
    'New resource: okta_request_conditions — manages all request conditions of a resource in one block and applies them one at a time in priority order. Use it when condition priority matters: multiple okta_request_condition resources are created in parallel, so their effective priority in Okta is nondeterministic. Do not manage the same resource with both.',
    'okta_request_condition: reordering ids in access_scope_settings or requester_settings no longer fails with "Provider produced inconsistent result after apply".',
    'okta_policy_rule_signon, okta_policy_rule_mfa: a policy\'s default rule can now be imported and updated (previously failed with "Default Rule is immutable"). Removing a default rule from config drops it from state instead of attempting a delete. Okta still manages priority, network_connection, network_includes, network_excludes, users_excluded and session_persistent on default rules — values set for them are ignored.',
    'okta_policy_rule_signon, okta_policy_rule_mfa: new computed (read-only) attribute system — true for the policy\'s default rule. Never set it in config.',
    'okta_app_oauth: new optional attribute dpop_bound_access_tokens (bool) — when true, the authorization server rejects token requests from this client that lack a DPoP header. Not listed in the v7.1.0 CHANGELOG (provider PR #2950).',
    'okta_group_memberships: API errors during update are now surfaced. Previously a failed add/remove (e.g. 403 E0000006 when the group has an Application Administrator role binding) was silently swallowed and the apply reported success, leaving drift. Not listed in the v7.1.0 CHANGELOG (provider PR #2921).',
  ],
  '8.0.0': [],
};

/**
 * Structured breaking changes for attributes that were renamed, removed, or
 * had their type/requiredness changed in a given provider version. Unlike
 * VERSION_ATTRIBUTE_NOTES (free-text, for display only), this map is
 * consumed by code: the validator (to upgrade generic "unknown attribute"
 * findings into specific fix guidance) and the Sync convert path (to
 * deterministically rewrite or flag affected HCL).
 */
export interface BreakingChange {
  resource: string;
  attribute: string;
  kind: 'renamed' | 'removed' | 'type_changed' | 'requiredness_changed';
  replacement?: string; // populated when kind === 'renamed'
  note: string;
  // Which HCL block kind this change applies to. Undefined/omitted means it
  // applies to both the resource and data source blocks of the same name.
  blockKind?: 'resource' | 'data_source';
}

export const VERSION_BREAKING_CHANGES: Record<ProviderVersion, BreakingChange[]> = {
  '6.6.1': [],
  '6.7.0': [],
  '6.8.0': [],
  '6.9.0': [],
  '6.10.0': [],
  '6.11.0': [],
  '6.12.0': [],
  '6.13.0': [],
  '6.14.0': [],
  '6.15.0': [],
  '7.0.0': [
    {
      resource: 'okta_threat_insight_settings',
      attribute: 'network_excludes',
      kind: 'renamed',
      replacement: 'exclude_zones',
      note: 'network_excludes was renamed to exclude_zones in provider v7.0.0.',
    },
    {
      resource: 'okta_role_subscription',
      attribute: 'role_type',
      kind: 'renamed',
      replacement: 'role_ref',
      note: 'role_type was renamed to role_ref in provider v7.0.0 (applies to both the resource and data source).',
    },
    {
      resource: 'okta_role_subscription',
      attribute: 'status',
      kind: 'removed',
      note: 'status became a computed (read-only) attribute in provider v7.0.0 — it can no longer be set in config. Remove it and manage subscription state via notification_type instead. (Note: the attribute still exists in the API/schema; "removed" here describes that it is no longer settable, not that it vanished.)',
      blockKind: 'resource',
    },
    {
      resource: 'okta_role_subscription',
      attribute: 'notification_type',
      kind: 'requiredness_changed',
      note: 'On the okta_role_subscription data source, notification_type became a computed (read-only) output in provider v7.0.0 — it can no longer be used to look up a subscription. Pass the notification type via id instead.',
      blockKind: 'data_source',
    },
    {
      resource: 'okta_role_subscription',
      attribute: 'id',
      kind: 'requiredness_changed',
      note: 'On the okta_role_subscription data source, id became required in provider v7.0.0 (previously optional) — it must now be set to the notification type to look up.',
      blockKind: 'data_source',
    },
    {
      resource: 'okta_template_sms',
      attribute: 'translations',
      kind: 'type_changed',
      note: 'translations changed from a nested block (repeated {language, template} blocks) to a single map(string) attribute in provider v7.0.0. This cannot be auto-migrated — update the block manually.',
    },
  ],
  '7.1.0': [],
  '8.0.0': [],
};

/**
 * Get all breaking changes applicable for a given version (cumulative,
 * same pattern as getAttributeNotesForVersion).
 */
export function getBreakingChangesForVersion(version: string): BreakingChange[] {
  const changes: BreakingChange[] = [];
  for (const v of SUPPORTED_VERSIONS) {
    if (compareVersions(v, version) <= 0) {
      changes.push(...VERSION_BREAKING_CHANGES[v]);
    }
  }
  return changes;
}

/**
 * Get all version additions applicable for a given version (cumulative).
 * For v6.8.0, returns additions from 6.6.1–6.8.0, minus any whose `until` is <= 6.8.0.
 */
export function getAdditionsForVersion(version: string): VersionAddition[] {
  const additions: VersionAddition[] = [];
  for (const v of SUPPORTED_VERSIONS) {
    if (compareVersions(v, version) <= 0) {
      additions.push(...VERSION_RESOURCE_ADDITIONS[v].filter(a => !a.until || compareVersions(version, a.until) < 0));
    }
  }
  return additions;
}

/**
 * Get all attribute notes applicable for a given version (cumulative).
 */
export function getAttributeNotesForVersion(version: string): string[] {
  const notes: string[] = [];
  for (const v of SUPPORTED_VERSIONS) {
    if (compareVersions(v, version) <= 0) {
      notes.push(...VERSION_ATTRIBUTE_NOTES[v]);
    }
  }
  return notes;
}
