# shellcheck shell=bash
#
# Steps 3 and 4: the root key, in the keyring and in the Podman secret. Sourced by
# setup.sh. Keys stay in shell variables and pipes, and are never printed.

# --- 3. root key -------------------------------------------------------------
# True when the secret service holds a matching item, locked or not. The reply
# lists object paths only, never secrets.
keyring_has_item() {
  local found
  found="$(busctl --user call "${SECRET_SERVICE[@]}" SearchItems 'a{ss}' \
    "$((${#KEYRING_ATTRS[@]} / 2))" "${KEYRING_ATTRS[@]}")" || die "Could not search the keyring"
  [ "$found" != "$NO_ITEMS_REPLY" ]
}

# Leaves ROOT_KEY empty only when there is no entry: treating a locked keyring
# as "no key" would replace a good key. secret-tool writes to stderr for some
# errors, but exits 1 silently when the unlock prompt is dismissed, so an empty
# result is confirmed with the secret service.
read_keyring_key() {
  local errors="$WORK_DIR/secret-tool.err"
  if ! ROOT_KEY="$(secret-tool lookup "${KEYRING_ATTRS[@]}" 2>"$errors")"; then
    ROOT_KEY=""
    [ ! -s "$errors" ] || die "Could not read the keyring (is it unlocked?): $(head -n 1 "$errors")"
  fi
  [ -z "$ROOT_KEY" ] || return 0
  if keyring_has_item; then
    die "The keyring has an entry '$KEYRING_LABEL' but did not return it. Unlock the keyring and rerun."
  fi
}

read_podman_secret() { # prints the secret; empty when there is none
  podman secret exists "$PODMAN_SECRET" || return 0
  podman secret inspect --showsecret --format '{{.SecretData}}' "$PODMAN_SECRET" ||
    die "Could not read the Podman secret $PODMAN_SECRET"
}

generate_root_key() {
  ROOT_KEY="ovrk_$(od -An -v -tx1 -N32 /dev/urandom | tr -d ' \n')"
  [[ "$ROOT_KEY" =~ $ROOT_KEY_PATTERN ]] || die "Could not generate a root key"
}

store_keyring_key() {
  local wanted="$ROOT_KEY"
  builtin printf '%s' "$wanted" | secret-tool store --label="$KEYRING_LABEL" "${KEYRING_ATTRS[@]}" ||
    die "Could not store the root key in the keyring"
  read_keyring_key
  [ "$ROOT_KEY" = "$wanted" ] || die "The keyring did not return the root key that was just stored"
  warn "New keyring entry '$KEYRING_LABEL'. Back it up with your other secrets."
}

ensure_root_key() {
  read_keyring_key
  if [ -n "$ROOT_KEY" ]; then
    [[ "$ROOT_KEY" =~ $ROOT_KEY_PATTERN ]] ||
      die "The keyring entry '$KEYRING_LABEL' is not a root key. Remove it with: secret-tool clear ${KEYRING_ATTRS[*]}"
    info "Root key found in the keyring"
    return
  fi
  ROOT_KEY="$(read_podman_secret)"
  if [[ "$ROOT_KEY" =~ $ROOT_KEY_PATTERN ]]; then
    info "Keyring entry missing; restoring it from the Podman secret"
  else
    info "Generating a new root key"
    generate_root_key
  fi
  store_keyring_key
}

# --- 4. Podman secret --------------------------------------------------------
ensure_podman_secret() {
  local current
  current="$(read_podman_secret)"
  if [ "$current" = "$ROOT_KEY" ]; then
    info "Podman secret is up to date"
    return
  fi
  builtin printf '%s' "$ROOT_KEY" | podman secret create --replace "$PODMAN_SECRET" - >/dev/null ||
    die "Could not create the Podman secret $PODMAN_SECRET"
  info "Podman secret written"
}
