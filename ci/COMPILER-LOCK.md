# STruCpp compiler input

The editor installs STruCpp through the root `package.json` and
`package-lock.json`. `npm ci` checks the archive integrity before running package
lifecycle scripts. `scripts/download-binaries.ts`, retained for existing setup,
postinstall and prestart entrypoints, verifies the installed compiler graph and
resources. It also sets up the HMI widgets introduced in Editor 4.4.0. Reinstall
the locked compiler with `npm ci`. The setup script accepts `--force` only when
HMI widget setup is enabled.

## Reviewed upstream input

The [OpenPLC Editor v4.4.0 release tree](https://github.com/Autonomy-Logic/openplc-editor/blob/v4.4.0/binary-versions.json) pins STruC++ v0.8.1.

| Field | Value |
| --- | --- |
| Release | [STruCpp v0.8.1](https://github.com/Autonomy-Logic/STruCpp/releases/tag/v0.8.1) |
| Source commit | `c66424cdcd08ea3c3725333770266a16c10b7113` |
| Annotated tag object | `884c0e8bc2ddc88becb6618b01b97dbf579647d6` |
| Asset | `strucpp-0.8.1.tgz`, GitHub asset ID `786237019` |
| Size | `3016813` bytes |
| SHA256 | `dc964997e2b4c65f00ec0a11f079f073d52099731042646c8730815f0dc98aaf` |
| Published | `2026-11-24T07:55:55Z` |

The SHA256 from the official GitHub release asset metadata was independently
checked against the downloaded archive. Its base64 encoding is stored as the
compiler's npm SRI value. The source tag is provenance for the upstream release,
not a claim that a local rebuild was compared byte for byte with the asset.

The seven production dependencies are taken from the
[upstream lock at the release commit](https://github.com/Autonomy-Logic/STruCpp/blob/c66424cdcd08ea3c3725333770266a16c10b7113/package-lock.json):
`chevrotain` and the five `@chevrotain/*` packages at `11.0.3`, plus
`lodash-es` at `4.17.21`. Each archive has an exact URL and SHA512 integrity in
the root lock. Updating a version, source or digest is a reviewed lock change.

## Checks and evidence

`ci/vx-check.sh` remains the single fork entrypoint invoked by the private
VxAHUControl dispatcher in the prepared Node 22 image. It writes:

- `reports/compiler-lock-tests.log`: Node built-in regression tests, including a
  local npm tarball fixture proving that a wrong SHA256 fails with `EINTEGRITY`
  before its install script runs; the matching SHA256 permits installation.
- `reports/compiler-lock-input.json`: pin/manifest/lock agreement and complete
  compiler production dependency graph, before installation.
- `reports/compiler-install.json`: the same graph checked against installed
  package names, versions, dependency declarations and required compiler files.

The JSON reports contain SHA256 hashes of `package-lock.json` and
`binary-versions.json`. The installed check is not a second content-hash audit of
`node_modules`; the preceding clean `npm ci` enforces archive integrity. Nested
compiler dependencies are rejected because this reviewed graph is flat.

These checks qualify installation inputs only. A successful Editor baseline,
ST-to-C++ smoke or runtime baseline does not qualify VxAHUControl operation on
the Wirenboard. That validation uses the connected WB 8.5 and the read-only
`wirenboard/wbqt.sh` deployment source through the existing AHU runner/workflow.
No runner or workflow is added to this public fork.

This change locks the compiler graph. The existing Electron postinstall still
installs the separate `release/app` native dependencies; qualifying that native
packaging path and the prepared image remains part of M01. The architecture
check now uses the already locked `ts-node`, replacing an undeclared `npx tsx`
that fetched a mutable latest package during validation.
