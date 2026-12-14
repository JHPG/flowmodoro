# COSMIC applet: `just cosmic <recipe>`. DMS plugin: `just dms <recipe>`.
mod cosmic
mod dms

default:
    @just --list --list-submodules

# every implementation's tests: run them after touching docs/file-format.md
test: cosmic::test dms::test
