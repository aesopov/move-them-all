# GamePush build

GamePush project 31540 has an independent web adapter in `web/gamepush/`.
Build it with `bash tools/build_gamepush.sh` (optional `GODOT` / `PYTHON` overrides).
The upload archive is `export/gamepush/merge-them-all-gamepush.zip`; the local
preview is `export/gamepush/web/`. Run `python3 tools/serve_web.py --directory
export/gamepush/web --port 8770` to preview it.

The Yandex command remains `bash tools/build_yandex.sh` and writes to
`export/yandex/`. GamePush does not package the Yandex SDK or bridge and does not
change the Yandex adapter, catalog, or release archive. Both targets compile the
same current game content. GamePush stages a private project copy and selects its sound subclass there;
the original project and Yandex audio code are not changed.
The GamePush shop/navigation files are independent copies to keep changes isolated.

## Configured

- Project ID and public client token in `web/gamepush/config.js` (not a server secret).
- SDK initialization before Godot; language, loading-ready and gameplay lifecycle.
- SDK pause/resume, fullscreen ads, focus restoration and unavailable-ad handling.
- SDK music/SFX mute state is applied before gameplay and on all six sound events.
  In-game music and SFX controls call the SDK; temporary platform muting never
  writes player preferences or unmutes the Master bus.
- All 13 products have their existing 256×256 purchase icons in the admin catalog.
- Private string player field `pairUpProgress`, default `{}`, in GamePush Players.
  No Yandex/legacy Godot saves are imported. Sync failures retry; account changes
  and another session require a reload. The SDK manages cloud/local synchronization.
- 13 permanent products, translated into seven languages, restored from SDK ownership.
  Tags match the existing game: `unlock_world_01`–`unlock_world_11`,
  `unlock_all_levels`, `disable_ads`. Permanent purchases are never consumed.
- Ruble prices in `publishing/gamepush/products.csv`: 99 per world, 499 for all
  levels, 199 to remove ads. Prices come from the SDK, never hard-coded in checkout.
  Unsupported or zero-price offers are hidden.

## Verified in the SDK test environment

Draft v6 is uploaded to GamePush hosting (not published). The real SDK test flow
completed a world-1 purchase; all ten world-1 levels remained unlocked after reload.
A cancelled world-2 checkout left the world locked and the shop responsive.
Saved board progress also survived reload. In v3, Chrome confirmed SDK music mute
reaches the Godot music control; a simulated fullscreen ad pauses gameplay, closes,
and resumes gameplay/Undo. Desktop and 375×667 portrait game/selection/shop layouts
were inspected. The restored world-1 entitlement is still present.
The v3 control-state checks missed silent browser output. v4 fixes the Godot web
Sample routing bug triggered by `AudioServer.add_bus()` (godotengine/godot#119026)
by growing `bus_count` instead. A local Chrome WebAudio destination analyser
measured zero output before the fix and nonzero music afterward (peak 0.044).
With music disabled, button/merge effects independently produced output (peak
0.162). These are browser signal measurements, not an acoustic speaker test.
Optional `?audio_debug=1` logs playback state; the analyser harness is local-only
and excluded from the upload ZIP.
Automated adapter, package and Yandex
regression checks passed. These tests use simulated currency, not real payments.

The existing moderation chat now includes a request to add VK Games and OK Games
alongside Pikabu, with self-employed onboarding/payout terms requested. No contract
was accepted and the draft was not published.

## Audio controls (v5)

Welcome and pause settings use compact checkboxes beside independent music/SFX
sliders. Muting preserves each volume; SFX enabled state is saved locally and
connected to GamePush's SFX mute API. Volume zero remains separate from the enabled
checkbox. Full Vivaldi attribution and source/license links are in the separate
Music credits overlay, reachable from a small localized link (all seven languages).
Chrome landscape and 375×667 portrait layouts and both checkbox interactions were
verified; headless music and GamePush sound checks passed. Only GamePush was built
and uploaded; the shared UI source will also apply on a future Yandex rebuild.

## Basic Sandbox checklist (v6)

The five non-automatic requirements have manual confirmation buttons in Sandbox;
an empty checkbox alone does not indicate a detected failure. Chrome testing
confirmed SDK French at startup, English fallback for unsupported Italian, and
music/SFX controls in the pause menu. Game controls emit SDK mute/unmute events;
SDK debug sound switches update Godot audio state in both directions (reopen the
pause menu to refresh its checkbox display).

The timing audit found that the hidden welcome scene signalled GameStart before
direct level loading finished. A GamePush-only Platform autoload now waits for
asset loading and the level intro animation, then signals readiness after drawing
the interactive screen. The staged build installs this override without changing
the Yandex autoload. Packaging and headless readiness/sound tests pass.
The hosted v6 cold launch stayed unready during loading, then emitted GameStart
with the interactive level intro; Play launched the restored level. After manual
confirmation the basic Sandbox checklist showed 9/9 (100%). This is developer
verification, not a moderation approval or the optional full testing checklist.

## Before release

Pikabu distribution is still under review. The admin platform picker does not yet
expose Pikabu for this project. GamePush must connect the distribution platform;
then verify its mapped catalog, real price/currency, checkout cancellation, purchase
restoration after reload and ads in its sandbox. A standalone local run does not
prove real Pikabu checkout or ad delivery. No real-money test purchase was made.
The local origin `http://127.0.0.1:8770` is enabled as a test site. Test mode
uses simulated GP currency; it does not charge rubles. The GamePush sandbox uses
the already configured `https://s3test.gamepush.com` test origin.
SDK sound controls are wired and covered by JavaScript and headless Godot tests.
The full cross-browser/device checklist is not certified: only Chrome desktop and
headless logic checks have been run here. Safari/iOS, Android, incognito, platform
monetization and cold-load timing still require target-environment validation.

The `skips_5` consumable is deliberately absent from this initial catalog/adapter.
Its intended price is 49 RUB. Add only after durable, idempotent credit fulfillment
and spending have been implemented and tested across retries/reloads/devices.
The unfinished direct-Pikabu backend in `server/pikabu/` is not used by this build.
GamePush manages verification and ownership for the supported permanent purchases.

Tests:

```
node tools/test_gamepush.cjs
node tools/test_gamepush_platform.cjs
python3 tools/test_gamepush_package.py
Godot --headless --path . --script tools/test_gamepush_sound.gd
Godot --headless --path . --script tools/test_gamepush_readiness.gd
```

References: https://docs.gamepush.com/docs/get-start/getting-started/,
https://docs.gamepush.com/docs/player/player-manager/,
https://docs.gamepush.com/docs/purchases/payments/,
https://docs.gamepush.com/ru/docs/distribution/pikabu/
