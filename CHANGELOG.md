# Changelog

## [1.0.7](https://github.com/Hushscript/hushscript-cli/compare/v1.0.6...v1.0.7) (2026-12-28)


### Bug Fixes

* **deps:** bump @hushscript/sdk to 1.2.5 ([ae6c7a0](https://github.com/Hushscript/hushscript-cli/commit/ae6c7a03d62218d73b485bd8b8153ee1d83c1808))

## [1.0.6](https://github.com/Hushscript/hushscript-cli/compare/v1.0.5...v1.0.6) (2026-12-21)


### Bug Fixes

* read a dash-led command option value as its value, not as a global option ([c6abdea](https://github.com/Hushscript/hushscript-cli/commit/c6abdea7e2e8832055e72e28f7e28e730e4b4791))

## [1.0.5](https://github.com/Hushscript/hushscript-cli/compare/v1.0.4...v1.0.5) (2026-12-21)


### Bug Fixes

* **deps:** bump @hushscript/sdk to 1.2.3 ([3da83b4](https://github.com/Hushscript/hushscript-cli/commit/3da83b4d29340ab0a6508b23b0679f819ee64070))

## [1.0.4](https://github.com/Hushscript/hushscript-cli/compare/v1.0.3...v1.0.4) (2026-12-01)


### Bug Fixes

* **deps:** parse arguments with the built-in `node:util` `parseArgs` instead of `commander`; commands, options, help, version output, errors and exit codes are unchanged, and `@hushscript/sdk` is now the only runtime dependency ([4559a37](https://github.com/Hushscript/hushscript-cli/commit/4559a3732e46cce75fa15dd0bf677045cd895571), [28468e9](https://github.com/Hushscript/hushscript-cli/commit/28468e94807f9b09e0acc01cd0625f360bd03d74))

## [1.0.3](https://github.com/Hushscript/hushscript-cli/compare/v1.0.2...v1.0.3) (2026-11-27)

### Features

* job output carries the new `vet_mode` and `keep_disfluencies` option keys (covered by the options fixture; no code change).

### Bug Fixes

* depends on `@hushscript/sdk` 1.2.0: `--translate` no longer turns speaker detection on, and more than 15 distinct targets is refused before any upload.
* the conformance suite is pinned to the `v1.1.0` tag.

### Documentation

* README links point at the live pricing page and the SDK section of the developers page; the old `/pricing` and `/sdks` URLs redirect there.

## [1.0.2](https://github.com/Hushscript/hushscript-cli/compare/v1.0.1...v1.0.2) (2026-10-31)


### Bug Fixes

* **deps:** update dependencies to latest ([1ace62a](https://github.com/Hushscript/hushscript-cli/commit/1ace62ab54b04230fc5d4327bbb3b3b4a3db69eb))

## [1.0.1](https://github.com/Hushscript/hushscript-cli/compare/v1.0.0...v1.0.1) (2026-10-13)


### Miscellaneous Chores

* release 1.0.1 ([ac3997c](https://github.com/Hushscript/hushscript-cli/commit/ac3997c29a4581dde189a7dd265cc9bc7226d828))

## 1.0.0 (2026-10-13)


### Features

* initial release ([8e79e83](https://github.com/Hushscript/hushscript-cli/commit/8e79e83391af1757687fc5247711b666d042b6a6))
