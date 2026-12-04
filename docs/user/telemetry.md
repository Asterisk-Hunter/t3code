# Product usage data and diagnostics

This privacy-focused source build disables automatic product analytics, relay traces, mobile crash reports, remote OpenTelemetry exports, agent-feedback delivery, and agent-activity publishing. Environment variables and saved preferences cannot opt these paths back in. Mobile OTA update checks are also off unless explicitly enabled. Local logs and diagnostics remain on disk.

## Product usage events

The production analytics service in this build rejects all events, including `T3CODE_TELEMETRY_ENABLED=true`; it does not create an analytics identity or send batches to `ingest.t3.codes`. The service's test layer still exercises event delivery for automated tests only.

## What this build disables

- Product usage events to `ingest.t3.codes`, even if `T3CODE_TELEMETRY_ENABLED=true` is set.
- T3 Connect relay traces, regardless of telemetry or OpenTelemetry environment overrides.
- Traces, metrics, and logs from configured OTLP endpoints. Existing endpoint settings are preserved but ignored; the Diagnostics controls are read-only.
- Mobile crash-report dispatch and connection traces, regardless of saved mobile preferences.
- Automatic mobile OTA checks; `T3CODE_MOBILE_UPDATES_ENABLED=1` explicitly enables them and contacts the EAS update project configured in the mobile app build.
- Agent feedback uploads and T3 Connect agent-activity publication. Locally stored feedback and existing preferences are not deleted.
- Automatic desktop startup and periodic update checks. `T3CODE_DISABLE_AUTO_UPDATE=false` explicitly re-enables them; manual checks and installs remain available when a trusted feed is configured. Do not configure or use a feed you do not control and trust.

## Relay connection diagnostics

T3 Connect relay traces, linking, pairing, and relay functionality are disabled in this build. If you explicitly initiate T3 account sign-in, authentication requests may still contact T3's authentication service, but sign-in does not establish a Connect session.

## Agent feedback

The agent-feedback feature may still save reports locally, but its delivery uses the disabled analytics service and cannot upload them in this build. Existing reports and settings are not automatically deleted; review or delete local reports yourself if you want to remove them.

## Agent activity for mobile notifications

The **Publish agent activity** preference is retained, but this build does not publish activity to a T3 Connect relay. This reporting preference does not enable Connect, whose linking, pairing, and relay functionality are disabled. User-initiated account authentication, if any, remains separate and does not establish a Connect session.

## Export diagnostics to your own OpenTelemetry receiver

**Settings → Maintenance → Diagnostics** displays saved endpoints but disables editing and testing. The server resolver ignores saved settings and `T3CODE_OTLP_*` / `OTEL_EXPORTER_OTLP_*` environment variables, so traces, metrics, and logs are not exported by the app.

## Local logs and remaining network traffic

Ordinary application logs and diagnostic files remain local under `T3CODE_HOME` (by default `%USERPROFILE%\.t3`). This fork does not upload those files automatically. Provider and model requests go to the provider you choose; they are not T3 telemetry. T3 Connect linking, pairing, and relay functionality are disabled in this build. An explicitly initiated T3 account sign-in may contact T3's authentication service, but does not establish a Connect session. For a strict no-T3-cloud setup, do not sign in; use local, LAN, or Tailscale access instead.

The updater is disabled by default so an official release cannot silently replace this fork. To receive upstream features, fetch and review source changes, merge them into your privacy branch, run the checks, and rebuild; see [Windows privacy-fork migration](./privacy-fork-migration.md).
