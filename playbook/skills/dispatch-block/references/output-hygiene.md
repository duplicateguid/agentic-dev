# Output Hygiene

Rules for handling the data produced during an investigation or review.

## Two-tier artefacts

| Tier                     | Contains                                                         | Storage                         | Committable?                 |
| ------------------------ | ---------------------------------------------------------------- | ------------------------------- | ---------------------------- |
| **Raw capture**          | Unfiltered command output, keystores, key/cert blobs, log extracts | Local ephemeral dir (see below) | No, always gitignored        |
| **Synthesised artefact** | Reports, findings, baseline deltas, remediation backlog          | Repo docs or agreed output path | Yes, after redaction         |

### Raw capture storage

Use a directory outside the committed tree, e.g. `investigation-artefacts/`. Before collecting
anything, verify it is ignored:

```bash
git check-ignore -v <dir>/ 2>/dev/null \
  || echo "WARNING: <dir>/ is NOT gitignored; add it before collecting data"
```

If it is not covered, add it to `.gitignore` first. Never rely on "I'll delete it before
committing".

### Check for accidentally tracked raw files

Before committing a run's output:

```bash
git ls-files -- <raw-dir>/ 2>/dev/null
# If any appear, untrack them (preserves the local file)
git rm --cached -r <raw-dir>/
```

## Redaction checklist

Anything leaving the raw tier must be redacted. Check for:

- [ ] Passwords (including default values and stats passwords in configs)
- [ ] Private keys (`-----BEGIN ... PRIVATE KEY-----` blocks, PFX contents, passphrases)
- [ ] Tokens and JWTs (bearer tokens, kubeconfig `token:` fields, SAS URLs)
- [ ] Credentials embedded in URLs (`https://user:pass@host/...`)
- [ ] Customer-identifying info, if the report may leave the org
- [ ] Full config dumps; excerpt the relevant stanza instead

Use explicit placeholders (`<redacted>`, `<keystore-password>`, `<redacted-jwt>`) rather than
`***`, so the redaction is intentional and reviewable. Omit private keys entirely and reference
them by fingerprint or serial.

## Automated check before committing

Run a local secret scan if one is available. A minimal sweep:

```bash
git diff --cached \
  | grep -iE '(password|passwd|secret|token|apikey|api_key)\s*[:=]\s*["'\''a-zA-Z0-9!@#$%^&*]+' \
  | grep -v '<redacted\|<.*-password>\|<.*-token>\|example\|placeholder'
```

Review anything it returns and redact it or confirm it is a placeholder.

## File permissions

```bash
chmod 700 <raw-dir>
chmod 600 <raw-dir>/*
```

## Retention

Keep raw captures for the active investigation only, then delete them; never archive them in
the repo. Commit synthesised artefacts. To preserve a historical raw capture for comparison,
export redacted excerpts into the synthesised artefact instead.
