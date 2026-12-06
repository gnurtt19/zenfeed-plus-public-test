# ZenFeed Plus 1.4.2 public test

A local Manifest V3 extension for the Facebook desktop home feed. The same package runs in Chromium-based browsers on Windows and macOS. Microsoft Edge on Windows has been exercised on a signed-in feed. macOS testing is open. Safari is outside this release.

## Try the extension

1. Download **zenfeed-plus-1.4.2-public-test.zip** from the GitHub prerelease and extract it to a folder you plan to keep.
2. In Microsoft Edge, open `edge://extensions`. In Google Chrome, open `chrome://extensions`.
3. Enable **Developer mode**, select **Load unpacked**, then select the extracted folder containing `manifest.json`. For a source checkout, select the `extension` folder.
4. Refresh Facebook and open ZenFeed Plus. The badge counts scanned cards. The popup shows filtering statistics and individual switches.

To update an existing unpacked installation, use the same installation folder, reload the extension and refresh Facebook.

## What to test

Check the first Sponsored post after a reload, suggested Groups and Pages, ordinary posts that should stay visible, scrolling, and switching individual filters off and back on. Report the OS, browser version, extension version and whether each case passed, failed or was not seen. Public issues are visible to everyone. Share only sanitized observations.

## Release status

- Manifest version 1.4.2, bundled rules version 1.4.1, nine enabled rules.
- Windows Edge 158.0.4370.45: 15 DOM regression checks and eight rule tests passed. Popup statistics and badge agreed. All seven settings controls passed. A live reload/scroll sample recorded no blocked application script or GraphQL request.
- Live effectiveness on the first Sponsored card and suggested Groups and Pages still needs confirmed examples. Scrolling occasionally exceeded 50 ms per frame.
- macOS: not tested. Edge and Chrome testers can use the same archive. Chrome-specific behavior also needs verification.

Filtering runs locally with extension storage and access to Facebook's desktop hosts. The extension provides English and Vietnamese controls. The [tester guide](extension/docs/tester-guide.md) describes the optional local diagnostics.

## Regression tests

Run `node --test tests/rules.test.cjs` with Node.js 18 or newer.
Run `python tests/run-edge.py` (or `python3 tests/run-edge.py` on macOS) for the synthetic Edge DOM checks. Set `ZENFEED_BROWSER` to override the browser executable.
