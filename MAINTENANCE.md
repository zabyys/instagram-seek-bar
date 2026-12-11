# Maintenance

Use GitHub Issues as the canonical support channel. After Firefox is public,
review new GitHub issues and Mozilla review notices. Prioritize confirmed
privacy/security issues, regressions with a reproduction, then compatibility
improvements. Never ask reporters for passwords or private Instagram media.

For each fix, add a regression test when possible, repeat the live Firefox
smoke test, bump the version, validate the exact ZIP, and verify the listing
after any update. Keep releases narrow and documented. Do not add diagnostics
that send data off the device.

Chrome and Edge: the content script is isolated from Firefox-specific APIs.
Create a separate manifest without Gecko keys, verify the permission prompt,
test real feeds in each browser, and review the relevant store rules only once
Firefox is stable. No cross-store purchases or enrollment without approval.
