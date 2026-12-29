# shellcheck shell=bash
#
# Steps 1, 2, 9 and 11: the files the pack installs, the checks before anything
# starts, the ov binary and the smoke test. Sourced by setup.sh.

# --- file helpers ------------------------------------------------------------
config_hash() { cat -- "$@" | sha256sum; }

stage_file() { # <final path>: sets STAGED_FILE to a new mode-600 file beside it
  STAGED_FILE="$(mktemp "$1.XXXXXX")"
}

commit_staged_file() { # <final path>
  mv -f -- "$STAGED_FILE" "$1"
  STAGED_FILE=""
}

# --- 1. pack files -----------------------------------------------------------
# Other programs share these directories, so new ones, missing parents included,
# get the usual mode 755 instead of what the script's umask gives. The subshell
# keeps that umask for everything else. install -d will not do: some
# implementations give missing parents 755, others apply the umask.
ensure_public_dir() { # <directory>
  [ -d "$1" ] || (umask 022 && mkdir -p "$1")
}

# A link counts as different: the server mounts ov.conf, and changing the mode
# of a link would change the file it points to.
pack_file_is_current() { # <source> <target>
  [ -f "$2" ] && [ ! -L "$2" ] && [ "$(config_hash "$1")" = "$(config_hash "$2")" ]
}

install_pack_file() { # <mode> <source> <target>
  [ -f "$2" ] || die "$2 is missing from the knowledge-base pack"
  [ ! -d "$3" ] || die "$3 is a directory. Remove it and rerun."
  if pack_file_is_current "$2" "$3"; then
    chmod "$1" "$3"
    return
  fi
  stage_file "$3"
  install -m "$1" "$2" "$STAGED_FILE"
  commit_staged_file "$3"
  info "Installed $3"
}

enable_autostart() {
  if systemctl --user is-enabled --quiet "$AUTOSTART_SERVICE" 2>/dev/null; then return 0; fi
  systemctl --user enable "$AUTOSTART_SERVICE" || die "Could not enable $AUTOSTART_SERVICE"
}

install_pack_files() {
  local entry mode file directory
  require_commands systemctl install sha256sum
  ensure_dir "$OV_DIR"
  chmod 700 "$OV_DIR" # it holds the user key
  for entry in "${PACK_FILES[@]}"; do
    IFS='|' read -r mode file directory <<<"$entry"
    ensure_public_dir "$directory"
    install_pack_file "$mode" "$SCRIPT_DIR/$file" "$directory/${file##*/}"
  done
  enable_autostart
}

# --- 2. preflight ------------------------------------------------------------
# Only a fully started pod accounts for a listener: while the unit is still
# activating, or looping through restarts, the port belongs to someone else.
check_port() {
  local listeners state
  listeners="$(ss -Hltn "sport = :$PORT")" || die "Could not check port $PORT"
  [ -n "$listeners" ] || return 0
  state="$(unit_state "$POD_SERVICE")"
  [ "$state" = active ] ||
    die "Port $PORT is in use, and $POD_SERVICE is not active (state: ${state:-unknown})"
}

preflight() {
  local file
  require_commands podman systemctl timeout secret-tool busctl curl python3 ss od install sha256sum
  for file in "${REQUIRED_FILES[@]}"; do
    [ -f "$file" ] || die "$file is missing. Rerun this script to install it."
  done
  SERVER_IMAGE="$(unit_image "$SERVER_UNIT_FILE")"
  OLLAMA_IMAGE="$(unit_image "$OLLAMA_UNIT_FILE")"
  [ -n "$SERVER_IMAGE" ] || die "No Image= line in $SERVER_UNIT_FILE"
  [ -n "$OLLAMA_IMAGE" ] || die "No Image= line in $OLLAMA_UNIT_FILE"
  STACK_HASH="$(config_hash "${STACK_FILES[@]}")"
  SERVER_HASH="$(config_hash "${SERVER_FILES[@]}")"
  check_port
}

# --- 9. CLI binary -----------------------------------------------------------
remove_extract_container() {
  podman rm -f -v --ignore "$EXTRACT_CONTAINER" >/dev/null || return 1
  EXTRACTING=0
}

ensure_cli() {
  local installed_from="" extracted="$WORK_DIR/ov"
  [ ! -f "$CLI_IMAGE_MARKER" ] || installed_from="$(<"$CLI_IMAGE_MARKER")"
  if [ -x "$CLI_BIN" ] && [ "$installed_from" = "$SERVER_IMAGE" ]; then
    info "ov is up to date"
    return
  fi
  ensure_dir "$CLI_BIN_DIR" "$STATE_DIR"
  EXTRACTING=1
  podman create --replace --pull=never --name "$EXTRACT_CONTAINER" "$SERVER_IMAGE" >/dev/null ||
    die "Could not create a container from $SERVER_IMAGE"
  podman cp "$EXTRACT_CONTAINER:$IMAGE_CLI_PATH" "$extracted" ||
    die "No ov binary at $IMAGE_CLI_PATH in $SERVER_IMAGE; update IMAGE_CLI_PATH for this version"
  remove_extract_container || die "Could not remove the container $EXTRACT_CONTAINER"
  stage_file "$CLI_BIN"
  install -m 755 "$extracted" "$STAGED_FILE"
  commit_staged_file "$CLI_BIN"
  builtin printf '%s\n' "$SERVER_IMAGE" >"$CLI_IMAGE_MARKER"
  info "Installed $CLI_BIN"
}

# --- 11. smoke test ----------------------------------------------------------
run_smoke_test() {
  OPENVIKING_LANG=en PATH="$CLI_BIN_DIR:$PATH" "$CLI_BIN_DIR/ov-smoke" || die "ov-smoke failed"
}
