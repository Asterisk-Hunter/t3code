# Freebuff provider

T3 can launch the Freebuff CLI as an ACP agent. The provider uses Freebuff's
existing CLI login; T3 does not receive or store the account token.

## Setup

1. Sign in with the official Freebuff CLI: `freebuff login`.
2. In T3, open **Settings → Providers**, choose **Show more**, and add
   **Freebuff**.
3. Use a packaged T3 build that includes Freebuff, or make the `freebuff`
   command available on the server's `PATH`.

The ACP process starts only when T3 launches the provider. If it reports that
Freebuff is not logged in, run `freebuff login` as the same Windows/macOS/Linux
user that runs T3, then retry. Windows fork builds can bundle the CLI; see the
[development guide](../operations/00_development.md#freebuff-acp-provider-windows).

## Free models and session status

The model picker lists only models that Freebuff currently reports as covered
by its daily free allowance. It hides plan-required, wallet-only, and unknown
eligibility entries. Where Freebuff reports a price, the picker shows its
usage multiplier; reasoning choices appear only for models that advertise
them. The displayed balance uses Freebuff's reported daily Freebucks, not the
wallet balance.

The first prompt starts a Freebuff session. T3 shows remaining time only when
the server reports an active session and expiry timestamp; no fixed one-hour
duration is guessed. When the session expires or ends, send a new prompt only
after the provider reports that a new session is available.

## Data sent to Freebuff

Freebuff is a hosted agent, not a local inference mode. Prompts, selected
project context/files, and tool results used for inference are sent to Freebuff
and may also be sent to the model provider selected by Freebuff. Use this
provider only with content you are comfortable sharing under Freebuff's and
the selected model provider's terms. T3 does not send the Freebuff login token
over ACP.

Paid-plan models and purchase flows are not exposed by the T3 provider. If no
free model is currently eligible, the model picker remains empty rather than
falling back to wallet or paid usage.
