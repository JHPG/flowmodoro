# Working on Flowmodoro

One timer, one implementation per desktop:

| Folder | What | Agent notes |
|--------|------|-------------|
| `cosmic/` | COSMIC panel applet, Rust | [`cosmic/AGENTS.md`](cosmic/AGENTS.md) |
| `dms/` | Dux Modular Shell plugin, QML + JS | [`dms/README.md`](dms/README.md#development) |
| `docs/` | shared file format, ADRs | |

- **The logic exists twice** (`cosmic/src/`, `dms/Flowmodoro.js`). A behaviour change or a bug
  fix goes into both, with tests on both sides.
- **The files are the contract.** Both implementations read and write the same state and
  history files; `docs/file-format.md` describes them. Change that page first, bump the header
  version, then update both implementations in the same change.
- `just test` at the root runs every implementation's tests.
- Terms are defined in `CONTEXT.md`; use them in code and docs.
