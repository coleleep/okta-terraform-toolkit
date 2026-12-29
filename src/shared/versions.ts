export const SUPPORTED_VERSIONS = ['6.6.1', '6.7.0', '6.8.0', '6.9.0', '6.10.0', '6.11.0', '6.12.0', '6.13.0', '6.14.0', '6.15.0', '7.0.0', '7.1.0', '8.0.0', '8.1.0', '8.2.0'] as const;
export type ProviderVersion = (typeof SUPPORTED_VERSIONS)[number];
export const DEFAULT_VERSION: ProviderVersion = '8.2.0';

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

  '8.0.0': [
    {
      type: 'devices',
      config: `
# Device assurance policies (v8.0.0 schema). One resource and one data source per platform:
# okta_policy_device_assurance_android / _chromeos / _ios / _macos / _windows.
# platform is required and must match the resource. Replaces the removed okta_device_assurance_policy data source.
# resource "okta_policy_device_assurance_macos" "example" {
#   name     = "macOS Baseline"
#   platform = "MACOS"
#
#   os_version {
#     minimum = "14.0"
#   }
#   screen_lock_type {
#     include = ["BIOMETRIC"]
#   }
#   disk_encryption_type {
#     include = ["ALL_INTERNAL_VOLUMES"]  # macOS/Windows; FULL and USER are Android/iOS values
#   }
#   grace_period {
#     type   = "BY_DURATION"  # BY_DATE_TIME is not supported yet in v8.0.0
#     expiry = "P30D"
#   }
# }
#
# data "okta_policy_device_assurance_macos" "example" {
#   id = "<device_assurance_policy_id>"
# }
#
# Custom device posture check (osquery-based), referenced from device assurance policies:
# resource "okta_device_posture_check" "example" {
#   name          = "Firewall enabled"
#   variable_name = "firewallEnabled"
#   platform      = "MACOS"
#   type          = "CUSTOM"
#   mapping_type  = "CHECKBOX"
#   query         = "SELECT CASE WHEN global_state = 0 THEN 0 ELSE 1 END AS firewall_enabled FROM alf;"
#   remediation_settings {
#     message {
#       custom_text = "Turn on the macOS firewall."
#     }
#   }
# }
`,
    },
    {
      type: 'behaviors',
      config: `
# Typed behavior detection rules (v8.0.0+). okta_behavior is deprecated in favor of these.
# State is not migrated automatically: import existing rules into the typed resource.
# resource "okta_behavior_anomalous_device" "example" {
#   name   = "New Device"
#   type   = "ANOMALOUS_DEVICE"
#   status = "ACTIVE"
#   settings {
#     max_events_used_for_evaluation = 50
#   }
# }
#
# resource "okta_behavior_anomalous_location" "example" {
#   name   = "New Location"
#   type   = "ANOMALOUS_LOCATION"
#   status = "ACTIVE"
#   settings {
#     granularity       = "LAT_LONG"
#     radius_kilometers = 20
#   }
# }
#
# resource "okta_behavior_anomalous_ip" "example" {
#   name   = "New IP"
#   type   = "ANOMALOUS_IP"
#   status = "ACTIVE"
# }
#
# resource "okta_behavior_velocity" "example" {
#   name   = "Impossible Travel"
#   type   = "VELOCITY"
#   status = "ACTIVE"
#   settings {
#     velocity_kph = 805
#   }
# }
`,
    },
    {
      type: 'authenticators',
      config: `
# Temporary Access Code authenticator (v8.0.0+). An org has only one: if it exists,
# create fails with 409 — import it instead. destroy only removes it from state.
# resource "okta_authenticator_tac" "example" {
#   key  = "tac"
#   name = "Temporary Access Code"
#
#   provider_tac {
#     type = "TAC"
#     configuration {
#       length            = 12
#       min_ttl           = 15
#       default_ttl       = 45
#       max_ttl           = 120
#       multi_use_allowed = false
#       complexity {
#         letters            = true
#         numbers            = true
#         special_characters = false
#       }
#     }
#   }
# }
# import {
#   to = okta_authenticator_tac.example
#   id = "<authenticator_id>"
# }
`,
    },
    {
      type: 'governance',
      config: `
# Resource collections (v8.0.0+): group apps and entitlements, then assign them together.
# resource "okta_collection" "example" {
#   name        = "Core Engineering Access"
#   description = "Entitlements required for core engineering access"
# }
#
# resource "okta_collections_resource" "example" {
#   collection_id = okta_collection.example.id
#   resource_orn  = "orn:okta:idp:<org_id>:apps:oidc_client:<app_id>"
#   entitlements {
#     id = "<entitlement_id>"
#     values {
#       id = "<entitlement_value_id>"
#     }
#   }
# }
#
# resource "okta_collections_assignment" "example" {
#   collection_id   = okta_collection.example.id
#   expiration_time = "2027-12-31T23:59:59Z"
#   time_zone       = "America/Toronto"
#   principal {
#     external_id = okta_user.example.id
#     type        = "OKTA_USER"
#   }
# }
`,
    },
    {
      type: 'orgSettings',
      config: `
# Org general settings, read-only (v8.0.0+): company name, subdomain, status, address, support contact.
# data "okta_org" "current" {}
`,
    },
    {
      type: 'policies',
      config: `
# okta_policy_rule_profile_enrollment (v8.0.0 schema). Settings now live under actions.
# A profile enrollment policy has one rule: import the existing Catch-all Rule rather than create.
# destroy now DELETES the rule in Okta — use terraform state rm to stop managing it.
# resource "okta_policy_rule_profile_enrollment" "example" {
#   policy_id = okta_policy_profile_enrollment.example.id
#   type      = "PROFILE_ENROLLMENT"
#   name      = "Catch-all Rule"
#   status    = "ACTIVE"
#
#   actions {
#     profile_enrollment {
#       access                       = "ALLOW"
#       unknown_user_action          = "REGISTER"
#       progressive_profiling_action = "DISABLED"
#       target_group_ids             = [okta_group.example.id]
#
#       activation_requirements {
#         email_verification = true
#       }
#       profile_attributes {
#         label    = "Email"
#         name     = "email"
#         required = true
#       }
#     }
#   }
# }
# import {
#   to = okta_policy_rule_profile_enrollment.example
#   id = "<policy_id>/<rule_id>"
# }
`,
    },
  ],

  '8.1.0': [],

  '8.2.0': [
    {
      type: 'behaviors',
      config: `
# NEW_ASN behavior detection rule (v8.2.0+): detects sign-ins from a new autonomous system number.
# resource "okta_behavior_new_asn" "example" {
#   name   = "New ASN"
#   type   = "NEW_ASN"
#   status = "ACTIVE"
#   settings {
#     max_events_used_for_evaluation = 50
#   }
# }
`,
    },
    {
      type: 'orgSettings',
      config: `
# Org-wide Attack Protection and Admin Console settings (v8.2.0+). Each is a singleton for the org.
# resource "okta_attack_protection_authenticator_settings" "example" {
#   verify_knowledge_second_when2fa_required = true
# }
#
# resource "okta_user_lockout_settings" "example" {
#   prevent_brute_force_lockout_from_unknown_devices = true
# }
#
# Requires Identity Threat Protection. destroy resets detection_method to STANDARD.
# resource "okta_breached_credential_protection" "example" {
#   detection_method = "STANDARD"
# }
#
# The only supported app_name is admin-console.
# resource "okta_first_party_app_settings" "admin_console" {
#   app_name                     = "admin-console"
#   session_idle_timeout_minutes = 15
# }
`,
    },
    {
      type: 'applications',
      config: `
# Interclient trust (v8.2.0+): let one app request interclient SSO to another.
# resource "okta_app_interclient_trust" "example" {
#   app_id         = okta_app_oauth.source.id
#   allowed_app_id = okta_app_oauth.target.id
# }
`,
    },
    {
      type: 'devices',
      config: `
# Map Trusted Certificate Authorities to a device-identity scope (v8.2.0+).
# The resource owns EVERY mapping for its scope: CAs not in ca_ids are unmapped,
# and destroy unmaps all of them. Import by scope.
# resource "okta_certificate_authority_mapping" "example" {
#   scope  = "DEVICE_REGISTRATION"  # or MANAGEMENT_ATTESTATION; changing it replaces the resource
#   ca_ids = ["<trusted_ca_id>"]
# }
`,
    },
  ],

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
  '8.0.0': [
    'BREAKING okta_policy_device_assurance_android/_chromeos/_ios/_macos/_windows: rewritten on the Device Assurance Policy API. platform is now required ("ANDROID", "CHROMEOS", "IOS", "MACOS", "WINDOWS"). os_version is a block { minimum, dynamic_version_requirement }. screenlock_type is renamed screen_lock_type and, like disk_encryption_type, is a block { include = [...] }. Flat tpsp_* attributes move under third_party_signal_providers { dtc { ... } } without the tpsp_ prefix (tpsp_builtin_dns_client_enabled → built_in_dns_client_enabled, tpsp_password_proctection_warning_trigger → password_protection_warning_trigger). created_date and last_update are removed. New: display_remediation_mode, grace_period { type, expiry } (BY_DURATION only — BY_DATE_TIME fails on read), os_version_constraints (Windows only), third_party_signal_providers.device_posture_id_p, android_device_trust (Android), dtc.managed_device (ChromeOS), dtc.antivirus_enabled (Windows).',
    'BREAKING: data source okta_device_assurance_policy removed. Use the per-platform data sources okta_policy_device_assurance_<platform> (lookup by id).',
    'BREAKING okta_policy_rule_profile_enrollment: rewritten on the Plugin Framework. type = "PROFILE_ENROLLMENT" is required. Settings move under actions { profile_enrollment { ... } }: inline_hook_id → pre_registration_inline_hooks { inline_hook_id, scopes }, target_group_id → target_group_ids (list), email_verification → activation_requirements { email_verification }. No provider defaults for access, email_verification, progressive_profiling_action or profile_attributes.required — set them explicitly. A profile enrollment policy has one rule: import the Catch-all Rule (<policy_id>/<rule_id>) rather than create. terraform destroy now deletes the rule in Okta (previously only removed it from state); use terraform state rm to stop managing it. ui_schema_id and the profile_attributes block also move under actions.profile_enrollment. Record the rule\'s ui_schema_id (terraform state show) while still on v7.1.0 or earlier — it is needed when rewriting. New: allowed_identifiers, priority, system, conditions.',
    'DEPRECATED okta_behavior (resource and data source): use the typed okta_behavior_anomalous_device, okta_behavior_anomalous_ip, okta_behavior_anomalous_location and okta_behavior_velocity. State is not migrated automatically — import existing rules into the typed resource and terraform state rm the old one.',
    'New resources: okta_collection, okta_collections_resource, okta_collections_assignment (Okta Identity Governance resource collections; assignment principal type OKTA_USER).',
    'New resource: okta_authenticator_tac (Temporary Access Code authenticator). An org has one TAC authenticator — creating fails with 409 if it exists, so import it. destroy only removes it from state.',
    'New resource: okta_device_posture_check (custom osquery-based device posture checks for device assurance policies).',
    'New data source: okta_org (org general settings, read-only).',
    'okta_app_oauth: inline jwks keys gain optional use ("sig" or "enc", default "sig") and kid is now optional. Fixed: applying inline jwks no longer resets each key\'s use to null in Okta (which broke private_key_jwt client auth), and refresh/import with an encryption key no longer fails with "Invalid address to set".',
    'okta_app_oauth: type is now optional — required unless preconfigured_app is set. The groups_claim warning only appears when groups_claim is configured.',
    'okta_app_saml: new optional saml_assertion_lifetime_seconds (resource and data source).',
    'okta_policy_password, okta_policy_password_default: new password_max_consecutive_repeating_characters and password_oel_statement (Limited GA, Identity Engine only).',
    'okta_post_auth_session_policy_rule: new optional priority; updates now send it, so priority no longer increases on every apply. okta_session_violation_policy_rule: an unset priority is no longer sent as 0.',
    'okta_group, okta_app_group_assignment, okta_app_user: delete treats 404 as success, so destroy no longer fails when Okta already removed the object (e.g. cascade-deleted app assignments).',
    'Provider auth: with private_key_jwt and DPoP-bound access tokens, applies under load no longer fail with "empty access token" or "The DPoP proof JWT has already been used". Token requests now retry 429s with a fresh DPoP proof and concurrent requests share one token request. Customers hitting these errors under parallelism should upgrade before lowering parallelism or max_retries workarounds.',
  ],
  '8.1.0': [
    'okta_campaign (resource and data source): reading a campaign in a Campaign Staging state (STAGING_ELIGIBLE, STAGING_IN_PROGRESS, STAGING_READY, STAGING_FAILED, STAGING_OUTDATED) no longer fails. On v8.0.0 and earlier the Governance SDK rejected these statuses, which (per the release notes) broke every plan and apply in orgs with Campaign Staging enabled. Upgrading to v8.1.0 is the fix; no config changes are needed and the schema only gains documentation of the status values.',
  ],
  '8.2.0': [
    'New resources and data sources for Okta for AI Agents (okta4aa): okta_ai_agent, okta_ai_agent_provider, okta_agent_gateway, okta_api_server, okta_mcp_server, okta_connection, okta_delegation_link, okta_client_auth_setting, okta_a2a_servers_authorization_server, okta_api_servers_authorization_server, okta_mcp_servers_authorization_server, okta_ai_agents_schema_default, and credentials resources okta_ai_agents_credentials_jwk_ec, _jwk_rsa, _jwks_uri, _public_key_mode and _secret. Most also have a data source, plus list data sources (okta_ai_agents, okta_mcp_servers, okta_agent_gateways_tools, okta_mcp_servers_tools, ...). okta_ai_agent takes profile { name } (required), oauth_client, sign_on_provider and resource_url.',
    'New resource okta_behavior_new_asn (and data source): behavior rule type NEW_ASN with settings { max_events_used_for_evaluation, min_events_needed_for_evaluation }. Sits alongside the v8.0.0 typed behavior resources.',
    'New org-wide singleton resources: okta_attack_protection_authenticator_settings (verify_knowledge_second_when2fa_required; unset attributes keep the org value on create), okta_user_lockout_settings (prevent_brute_force_lockout_from_unknown_devices), okta_bot_protection (level, mode, enforcement_type, supported_flows; destroy resets to Okta default), okta_breached_credential_protection (detection_method; requires Identity Threat Protection; destroy resets to STANDARD), okta_first_party_app_settings (app_name = "admin-console", session_idle_timeout_minutes, session_max_lifetime_minutes). Data sources: okta_authenticator_setting, okta_bot_protection_configuration, okta_breached_credential_protection_configuration, okta_user_lockout_setting, okta_first_party_app_setting.',
    'New resource okta_certificate_authority_mapping: maps Trusted Certificate Authorities to a scope (DEVICE_REGISTRATION or MANAGEMENT_ATTESTATION). It owns every mapping for its scope: CAs missing from ca_ids are unmapped and destroy unmaps all. Import by scope.',
    'New resources: okta_app_interclient_trust (data sources okta_apps_interclient_allowed_app, okta_apps_interclient_target_app), okta_brand_sign_out_page (destroy restores the Okta-hosted sign-out page; data source okta_brands_pages_sign_out_customized), okta_authenticator_aaguid (custom WebAuthn AAGUIDs), okta_agent_pools_updates_setting (directory agent update settings; data source okta_agent_pool lists pools).',
    'New list data sources: okta_collections (all pages, optional filter, include_counts), okta_push_providers, okta_api_tokens, okta_captchas, okta_authorization_server_credential_keys, okta_authorization_server_policy_rules, okta_device_posture_checks, okta_device_posture_checks_default, okta_policy_device_assurances.',
    'Provider block: new optional app_read_batching (default false). When true, okta_app_group_assignment and okta_push_group refreshes share paginated app reads instead of one API call per resource, which speeds up configs managing many groups per app. Cached collections expire after 30 seconds and are bypassed after management writes.',
    'okta_authenticator (resource and data source): settings keys the provider did not model are now sent and read back. Before 8.2.0 they were dropped, so Okta reset them on every update, e.g. the email authenticator tokenSettings (characterSet, codeLength) reverted to 6 digits and NUMERIC. Keys Okta returns but you did not set (such as oauthClientId on custom_app) no longer produce a diff.',
    'okta_user_schema_property, okta_user_base_schema_property, okta_app_user_schema_property, okta_app_user_base_schema_property: concurrent writes to the same schema are now serialized. Previously Okta silently dropped some parallel changes, causing drift on the next plan. Upgrading is the fix; lowering parallelism is no longer needed for this.',
    'okta_policy_device_assurance_<platform>: errors now include Okta errorSummary/errorCode/errorCauses. windows dynamic_version_requirement in os_version_constraints is now sent (it caused a 500 before). grace_period.expiry keeps the configured form for equivalent values (P7D vs PT168H), fixing "Provider produced inconsistent result after apply". Updating with device_posture_id_p but no managed/compliant no longer fails.',
    'okta_request_condition(s): removing the access_duration_settings block now removes the duration in Okta (previously caused "inconsistent result after apply"). okta_idp_oidc: no longer panics at validate/plan when participate_slo or slo_url is unknown (e.g. set from a variable or another resource); the slo_url check runs again at apply.',
  ],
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
  // Flag the block when the attribute is ABSENT (a newly required attribute)
  // instead of when it is present.
  whenMissing?: boolean;
  // Validator severity override; defaults to error for renamed/removed and
  // warning otherwise. Use 'error' when the old config can no longer plan.
  severity?: 'error' | 'warning';
}

// v8.0.0 device assurance rewrite. Old flat tpsp_* attributes moved under
// third_party_signal_providers { dtc { ... } } without the prefix; [old, new].
const DTC_COMMON: [string, string][] = [
  ['tpsp_browser_version', 'browser_version { minimum = ... }'],
  ['tpsp_builtin_dns_client_enabled', 'built_in_dns_client_enabled'],
  ['tpsp_chrome_remote_desktop_app_blocked', 'chrome_remote_desktop_app_blocked'],
  ['tpsp_device_enrollment_domain', 'device_enrollment_domain'],
  ['tpsp_disk_encrypted', 'disk_encrypted'],
  ['tpsp_key_trust_level', 'key_trust_level'],
  ['tpsp_os_firewall', 'os_firewall'],
  ['tpsp_os_version', 'os_version { minimum = ... }'],
  ['tpsp_password_proctection_warning_trigger', 'password_protection_warning_trigger'],
  ['tpsp_realtime_url_check_mode', 'realtime_url_check_mode'],
  ['tpsp_safe_browsing_protection_level', 'safe_browsing_protection_level'],
  ['tpsp_screen_lock_secured', 'screen_lock_secured'],
  ['tpsp_site_isolation_enabled', 'site_isolation_enabled'],
];
const DTC_CHROMEOS: [string, string][] = [['tpsp_allow_screen_lock', 'allow_screen_lock'], ...DTC_COMMON];
const DTC_MACOS = DTC_COMMON;
const DTC_WINDOWS: [string, string][] = [
  ...DTC_COMMON,
  ['tpsp_crowd_strike_agent_id', 'crowd_strike_agent_id'],
  ['tpsp_crowd_strike_customer_id', 'crowd_strike_customer_id'],
  ['tpsp_secure_boot_enabled', 'secure_boot_enabled'],
  ['tpsp_third_party_blocking_enabled', 'third_party_blocking_enabled'],
  ['tpsp_windows_machine_domain', 'windows_machine_domain'],
  ['tpsp_windows_user_domain', 'windows_user_domain'],
];

const DEVICE_ASSURANCE_SHAPE_NOTES: Record<string, string> = {
  os_version: 'os_version changed from a string to a block: os_version { minimum = "..." }.',
  screenlock_type: 'screenlock_type was renamed to screen_lock_type and changed from a list to a block: screen_lock_type { include = [...] }.',
  disk_encryption_type: 'disk_encryption_type changed from a list to a block: disk_encryption_type { include = [...] }.',
  third_party_signal_providers: 'third_party_signal_providers changed from a bool to a block; the tpsp_* settings now live in third_party_signal_providers { dtc { ... } }.',
};

function deviceAssuranceChanges(platform: string, reshaped: string[], dtc: [string, string][]): BreakingChange[] {
  const resource = `okta_policy_device_assurance_${platform}`;
  const required = `platform = "${platform.toUpperCase()}" is now required on ${resource}.`;
  return [
    {
      resource,
      attribute: 'platform',
      kind: 'requiredness_changed',
      whenMissing: true,
      severity: 'error',
      note: `${required} It was computed before provider v8.0.0, so existing configs don't set it.`,
      blockKind: 'resource',
    },
    ...reshaped.map((attribute): BreakingChange => ({
      resource,
      attribute,
      kind: 'type_changed',
      note: `${DEVICE_ASSURANCE_SHAPE_NOTES[attribute]} (provider v8.0.0) ${required}`,
      blockKind: 'resource',
      severity: 'error',
    })),
    ...dtc.map(([attribute, target]): BreakingChange => ({
      resource,
      attribute,
      kind: 'type_changed',
      note: `${attribute} moved to third_party_signal_providers { dtc { ${target} } } in provider v8.0.0. ${required}`,
      blockKind: 'resource',
      severity: 'error',
    })),
  ];
}

// v8.0.0 okta_policy_rule_profile_enrollment rewrite; [old attribute, new location].
const PROFILE_ENROLLMENT_MOVES: [string, string][] = [
  ['access', 'access'],
  ['email_verification', 'activation_requirements { email_verification = ... }'],
  ['enroll_authenticator_types', 'enroll_authenticator_types (now an ordered list)'],
  ['inline_hook_id', 'pre_registration_inline_hooks { inline_hook_id = ..., scopes = [...] }'],
  ['progressive_profiling_action', 'progressive_profiling_action'],
  ['target_group_id', 'target_group_ids = [<group_id>] (now a list)'],
  ['ui_schema_id', 'ui_schema_id'],
  ['unknown_user_action', 'unknown_user_action'],
];

/**
 * Blanks everything inside nested `{ ... }` blocks of a resource body, keeping
 * length and newlines so offsets still line up with the original. Breaking
 * changes describe top-level attributes; without this, an already-migrated
 * config (e.g. v8.0.0 `actions { profile_enrollment { access = ... } }`) would
 * be flagged for the old top-level `access`.
 *
 * Braces inside "strings" and #, // comments are ignored, and depth never goes
 * negative, so a stray brace in a description or comment can't hide or expose
 * the wrong attributes. Iterates by UTF-16 index (not code point) so the output
 * length always equals the input length.
 */
export function maskNestedBlocks(body: string): string {
  let depth = 0;
  let inString = false;
  let inComment = false;
  let out = '';
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '\n') {
      inComment = false;
      out += ch;
      continue;
    }
    if (!inString && !inComment) {
      if (ch === '#' || (ch === '/' && body[i + 1] === '/')) inComment = true;
      else if (ch === '"') inString = true;
      else if (ch === '}') depth = Math.max(0, depth - 1);
    } else if (inString && ch === '"' && body[i - 1] !== '\\') {
      inString = false;
      out += depth > 0 ? ' ' : ch;
      continue;
    }
    out += depth > 0 ? ' ' : ch;
    if (ch === '{' && !inString && !inComment) depth += 1;
  }
  return out;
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
  '8.0.0': [
    ...deviceAssuranceChanges('android', ['os_version', 'screenlock_type', 'disk_encryption_type'], []),
    ...deviceAssuranceChanges('ios', ['os_version', 'screenlock_type'], []),
    ...deviceAssuranceChanges('chromeos', [], DTC_CHROMEOS),
    ...deviceAssuranceChanges('macos', ['os_version', 'screenlock_type', 'disk_encryption_type', 'third_party_signal_providers'], DTC_MACOS),
    ...deviceAssuranceChanges('windows', ['os_version', 'screenlock_type', 'disk_encryption_type', 'third_party_signal_providers'], DTC_WINDOWS),
    ...PROFILE_ENROLLMENT_MOVES.map(([attribute, target]): BreakingChange => ({
      resource: 'okta_policy_rule_profile_enrollment',
      attribute,
      kind: 'type_changed',
      note: `okta_policy_rule_profile_enrollment was rewritten in provider v8.0.0: ${attribute} moved to actions { profile_enrollment { ${target} } }. Also set type = "PROFILE_ENROLLMENT" and name = "Catch-all Rule", then terraform state rm and re-import the rule (<policy_id>/<rule_id>). The provider no longer sends defaults for access, email_verification or progressive_profiling_action — set them explicitly. terraform destroy now deletes the rule in Okta; use terraform state rm to stop managing it.`,
      blockKind: 'resource',
      severity: 'error',
    })),
  ],
  '8.1.0': [],
  '8.2.0': [],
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
