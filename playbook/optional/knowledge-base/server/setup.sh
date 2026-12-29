#!/usr/bin/env bash
#
# setup.sh
#
# Brings up the local OpenViking knowledge base (embeddings only, rootless
# Podman). The files next to this script are copied into place first: the units
# to ~/.config/containers/systemd and ~/.config/systemd/user, the server and CLI
# settings to ~/.openviking, and ov-smoke to ~/.local/bin. A file that differs
# from the copy here is replaced, so make changes here, not in the installed file.
#
# WHY THE ORDER MATTERS
# ---------------------
# The server embeds its built-in directories on first start. Work that fails
# three times is not retried, so Ollama must be up, with the model pulled,
# before the server starts. The units set StartWithPod=false on both containers,
# so starting openviking-ollama.service starts the pod and Ollama but not the
# server (without that setting, quadlet's pod service wants every container).
# Stopping the server and masking its unit (runtime only) until the model is
# there are defensive: they hold the server back whatever the units on disk say.
#
# WHY THERE IS A LANGUAGE MODEL IN THE ACCOUNT REQUEST
# ----------------------------------------------------
# OpenViking v0.5.10 refuses to create an account without one. The placeholder
# below (model "none", dummy key, closed local port) satisfies that check;
# nothing ever answers behind it.
#
# KEYS
# ----
# Two keys exist. The root key is generated here, kept in the GNOME keyring and
# copied into the Podman secret. The user key is issued by the server and kept
# only in ~/.openviking/ovcli.conf; it cannot be read back from the server, so a
# lost or rejected one is replaced by a new one. Keys move through shell
# variables, pipes and mode-600 files, never through a command's arguments, and
# are never printed. Every printf that handles one is the bash builtin.
#
# Idempotent: each step checks the current state before acting. A running
# service is restarted when its image differs from the pinned one, or when its
# unit file or ov.conf differs from what this script last applied successfully
# (hashes in ~/.local/state/openviking). Restarts made outside the script are
# not recorded: if changed files were applied that way (copied by hand, then a
# reboot or a manual restart) and later reverted, the script sees no difference.
# To apply the current files to the whole stack then, run:
#   systemctl --user daemon-reload
#   systemctl --user restart openviking-pod.service
#   systemctl --user start openviking.service
# Restarting the pod restarts only the containers that are running. A stopped or
# failed server stays down (StartWithPod=false) until the last command, which
# does nothing when the server is already up.
#
# OPENVIKING_SETUP_WAIT_ATTEMPTS overrides how long the waits last, and
# OPENVIKING_SETUP_UNIT_TIMEOUT how many seconds a systemctl start, stop or
# restart may take. A start or restart that runs out of time is cancelled.

set -euo pipefail
# An inherited xtrace would write keys to stderr, and allexport would put them
# in the environment of every child process.
set +ax
# A name the caller exported keeps that attribute when assigned here, so drop
# every variable that will hold a key.
unset ROOT_KEY USER_KEY current wanted
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# --- output and shared helpers -----------------------------------------------
readonly C_GREEN=$'\033[0;32m' C_YELLOW=$'\033[0;33m' C_RED=$'\033[0;31m'
readonly C_CYAN=$'\033[0;36m' C_RESET=$'\033[0m'

log() { printf '%s==>%s %s\n' "$C_CYAN" "$C_RESET" "$*"; }
info() { printf '    %s\n' "$*"; }
success() { printf '%s✓%s %s\n' "$C_GREEN" "$C_RESET" "$*"; }
warn() { printf '%s!%s %s\n' "$C_YELLOW" "$C_RESET" "$*" >&2; }
err() { printf '%s✗%s %s\n' "$C_RED" "$C_RESET" "$*" >&2; }
die() {
  err "$*"
  exit 1
}

require_not_root() {
  if [ "$EUID" -eq 0 ]; then
    die "Do not run this script as root/sudo. Run it as your normal user; it will call sudo when needed."
  fi
}

ensure_dir() { mkdir -p "$@"; }

# --- constants ---------------------------------------------------------------
readonly QUADLET_DIR="$HOME/.config/containers/systemd"
readonly USER_UNIT_DIR="$HOME/.config/systemd/user"
readonly OV_DIR="$HOME/.openviking"
readonly SERVER_CONF="$OV_DIR/ov.conf"
readonly CLI_CONF="$OV_DIR/ovcli.conf"
readonly CLI_BIN_DIR="$HOME/.local/bin"
readonly CLI_BIN="$CLI_BIN_DIR/ov"
readonly STATE_DIR="$HOME/.local/state/openviking"
readonly CLI_IMAGE_MARKER="$STATE_DIR/ov-cli-image" # image the installed ov came from

readonly POD_SERVICE="openviking-pod.service"
readonly SERVER_SERVICE="openviking.service"
readonly OLLAMA_SERVICE="openviking-ollama.service"
readonly AUTOSTART_SERVICE="openviking-autostart.service"
readonly SERVER_CONTAINER="openviking"
readonly OLLAMA_CONTAINER="openviking-ollama"
readonly POD_UNIT_FILE="$QUADLET_DIR/openviking.pod"
readonly SERVER_UNIT_FILE="$QUADLET_DIR/openviking.container"
readonly OLLAMA_UNIT_FILE="$QUADLET_DIR/openviking-ollama.container"
readonly VOLUMES=(openviking-data openviking-ollama)
readonly REQUIRED_FILES=(
  "$POD_UNIT_FILE"
  "$SERVER_UNIT_FILE"
  "$OLLAMA_UNIT_FILE"
  "$QUADLET_DIR/openviking-data.volume"
  "$QUADLET_DIR/openviking-ollama.volume"
  "$SERVER_CONF"
)
# "mode|file next to this script|directory it is installed in"
readonly PACK_FILES=(
  "644|quadlet/openviking.pod|$QUADLET_DIR"
  "644|quadlet/openviking.container|$QUADLET_DIR"
  "644|quadlet/openviking-ollama.container|$QUADLET_DIR"
  "644|quadlet/openviking-data.volume|$QUADLET_DIR"
  "644|quadlet/openviking-ollama.volume|$QUADLET_DIR"
  "644|systemd-user/$AUTOSTART_SERVICE|$USER_UNIT_DIR"
  "644|openviking/ov.conf|$OV_DIR"
  "644|openviking/ovcli.settings.conf|$OV_DIR"
  "755|ov-smoke|$CLI_BIN_DIR"
)
# What a restart applies, and where the applied hash is kept. A change to the
# first set restarts the whole pod. Volume units are left out: a restart does
# not change an existing volume.
readonly STACK_FILES=("$POD_UNIT_FILE" "$OLLAMA_UNIT_FILE")
readonly SERVER_FILES=("$SERVER_UNIT_FILE" "$SERVER_CONF")
readonly STACK_RECORD="$STATE_DIR/applied-stack-config"
readonly SERVER_RECORD="$STATE_DIR/applied-server-config"

readonly PORT=1933
readonly SERVER_URL="http://127.0.0.1:$PORT"
readonly EMBEDDING_MODEL="nomic-embed-text"
readonly PODMAN_SECRET="openviking-root-key"

# Keyring entry.
readonly KEYRING_LABEL="OpenViking root key"
readonly KEYRING_ATTRS=(service openviking type root-key)
readonly SECRET_SERVICE=(org.freedesktop.secrets /org/freedesktop/secrets org.freedesktop.Secret.Service)
readonly NO_ITEMS_REPLY="aoao 0 0" # SearchItems: nothing unlocked, nothing locked

readonly ACCOUNT_ID="local"
readonly ADMIN_USER_ID="admin"
USER_ID="$(id -un)" # assigned apart from readonly, which would hide a failure
readonly USER_ID
readonly ACCOUNTS_PATH="/api/v1/admin/accounts"
readonly ACCOUNT_PATH="$ACCOUNTS_PATH/$ACCOUNT_ID"
readonly USERS_PATH="$ACCOUNT_PATH/users"
readonly USER_PATH="$USERS_PATH/$USER_ID"
readonly USER_KEY_PATH="$USER_PATH/key"
readonly WHOAMI_PATH="/api/v1/system/status"

readonly ACCOUNT_BODY='{"account_id":"'"$ACCOUNT_ID"'","admin_user_id":"'"$ADMIN_USER_ID"'",
  "settings":{"vlm":{"model":"none","credentials":[
    {"provider":"openai","api_key":"unused","api_base":"http://127.0.0.1:9/v1"}]}}}'
readonly USER_BODY='{"user_id":"'"$USER_ID"'","role":"user"}'

readonly ROOT_KEY_PATTERN='^ovrk_[0-9a-f]{64}$'
readonly USER_KEY_PATTERN='^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$'

readonly IMAGE_CLI_PATH="/app/.venv/lib/python3.13/site-packages/openviking/bin/ov"
readonly EXTRACT_CONTAINER="openviking-cli-extract"

readonly WAIT_ATTEMPTS_VAR="OPENVIKING_SETUP_WAIT_ATTEMPTS"
readonly WAIT_ATTEMPTS="${!WAIT_ATTEMPTS_VAR:-90}"
# A unit with Notify=healthy and RestartMode=direct can stay "activating" for
# ever, so systemd's own start timeout does not bound a systemctl call. Images
# are pulled beforehand; the default still leaves a slow first start ample time.
readonly UNIT_TIMEOUT_VAR="OPENVIKING_SETUP_UNIT_TIMEOUT"
readonly UNIT_TIMEOUT="${!UNIT_TIMEOUT_VAR:-900}"
readonly UNIT_KILL_AFTER=10        # seconds from TERM to KILL
readonly TIMED_OUT_STATUSES=(124 137) # timeout's status after TERM and after KILL
readonly COUNT_PATTERN='^[1-9][0-9]{0,4}$'
readonly WAIT_DELAY=2
readonly HTTP_TIMEOUT=120
readonly HTTP_OK=200
readonly HTTP_UNAUTHENTICATED=401
readonly HTTP_NOT_FOUND=404

# --- state -------------------------------------------------------------------
DRY_RUN=0
TEARDOWN=0
DELETE_VOLUMES=0

WORK_DIR=""        # private scratch directory; API responses contain keys
RESPONSE=""        # body of the last API call
HTTP_CODE=""       # status of the last API call
STAGED_FILE=""     # half-written file next to its final location
EXTRACTING=0       # 1 while the CLI extraction container may exist
SERVER_MASKED=0    # 1 while the server unit is masked by this run
ROOT_KEY=""
USER_KEY=""        # set only when ovcli.conf has to be (re)written
SERVER_IMAGE=""
OLLAMA_IMAGE=""
STACK_HASH=""      # of the files as this run found them
SERVER_HASH=""

# --- steps -------------------------------------------------------------------
# "function|description", in execution order. --dry-run prints the same tables
# the real run iterates, so the two cannot drift apart.
readonly SETUP_STEPS=(
  "install_pack_files|Copy the units, settings and ov-smoke into place where they differ, and enable $AUTOSTART_SERVICE"
  "preflight|Check required commands, the installed units and ov.conf, and that port $PORT is free or ours"
  "ensure_root_key|Generate the root key once and store it in the keyring (secret-tool)"
  "ensure_podman_secret|Create the Podman secret $PODMAN_SECRET, or replace it if it differs from the keyring"
  "load_units_and_images|systemctl --user daemon-reload, then podman pull the images pinned in the units"
  "ensure_ollama|Start or restart $OLLAMA_SERVICE with the server held back, then ollama pull $EMBEDDING_MODEL"
  "ensure_server|Start $SERVER_SERVICE, restarting it if its image or config changed, and wait for $SERVER_URL/ready"
  "ensure_user_key|Create account '$ACCOUNT_ID' and user '$USER_ID', or issue a new user key if the current one is missing or rejected"
  "ensure_cli|Copy the ov binary out of the server image to $CLI_BIN when the pinned image changed"
  "ensure_cli_config|Write the user key to $CLI_CONF (mode 600), check that the server accepts it, and run ov health"
  "run_smoke_test|Run ov-smoke"
)
readonly STOP_STEP="stop_stack|Stop $SERVER_SERVICE, $OLLAMA_SERVICE and $POD_SERVICE"
readonly DELETE_VOLUMES_STEP="delete_volumes|Delete the volumes ${VOLUMES[*]} (all content, accounts and the model)"

usage() {
  cat <<'EOF'
Usage: setup.sh [--dry-run] [--teardown [--delete-volumes]] [--help]

  (no flags)         Set up the stack. Safe to rerun; finished steps are skipped.
  --teardown         Stop the pod. Volumes, keys, the CLI and config are kept.
  --delete-volumes   With --teardown, also delete the data and model volumes.
                     This cannot be undone.
  --dry-run          Print the steps of the selected action without acting.
  --help             Show this help.
EOF
}

usage_error() {
  err "$1"
  usage >&2
  exit 2
}

parse_args() {
  while [ $# -gt 0 ]; do
    case "$1" in
      --dry-run) DRY_RUN=1 ;;
      --teardown) TEARDOWN=1 ;;
      --delete-volumes) DELETE_VOLUMES=1 ;;
      -h | --help)
        usage
        exit 0
        ;;
      *) usage_error "Unknown option: $1" ;;
    esac
    shift
  done
  if [ "$DELETE_VOLUMES" -eq 1 ] && [ "$TEARDOWN" -eq 0 ]; then
    usage_error "--delete-volumes only works together with --teardown"
  fi
}

# --- cleanup -----------------------------------------------------------------
cleanup() {
  [ -z "$STAGED_FILE" ] || rm -f -- "$STAGED_FILE" || true
  [ -z "$WORK_DIR" ] || rm -rf -- "$WORK_DIR" || true
  [ "$EXTRACTING" -eq 0 ] || remove_extract_container || true
  if [ "$SERVER_MASKED" -eq 1 ]; then
    unmask_server || warn "Could not unmask $SERVER_SERVICE; run: systemctl --user unmask --runtime $SERVER_SERVICE"
  fi
}

start_session() {
  trap cleanup EXIT
  trap 'exit 129' HUP
  trap 'exit 130' INT
  trap 'exit 143' TERM
  WORK_DIR="$(mktemp -d "${XDG_RUNTIME_DIR:-${TMPDIR:-/tmp}}/setup-openviking.XXXXXX")"
  RESPONSE="$WORK_DIR/response.json"
}

# --- systemd helpers ---------------------------------------------------------
unit_property() { # <unit> <property>
  systemctl --user show --property="$2" --value "$1"
}

unit_state() { # <unit>: prints its ActiveState
  unit_property "$1" ActiveState || die "Could not query $1 (is the systemd user session running?)"
}

# True unless the unit is stopped. A unit that is still starting or being
# restarted by systemd counts as running.
unit_is_running() {
  local state
  state="$(unit_state "$1")" || exit 1
  case "$state" in
    inactive | failed) return 1 ;;
    "") die "systemd reported no state for $1" ;;
    *) return 0 ;;
  esac
}

# Killing the systemctl client leaves its job queued, and systemd would go on
# retrying the unit. --no-block keeps the cancellation itself from hanging.
cancel_start() { # <unit>
  systemctl --user stop --no-block "$1" >/dev/null 2>&1 ||
    warn "Could not cancel the start of $1; run: systemctl --user stop $1"
}

timed_out() { [[ " ${TIMED_OUT_STATUSES[*]} " == *" $1 "* ]]; } # <exit status>

unit_action_failed() { # <start|stop|restart> <unit> <exit status>
  local reason="Could not $1 $2"
  if timed_out "$3"; then
    reason+=" within $UNIT_TIMEOUT seconds"
    [ "$1" = stop ] || cancel_start "$2"
  fi
  die "$reason. See: journalctl --user -u $2"
}

# --foreground keeps systemctl in the terminal's process group, so that Ctrl-C
# still interrupts the wait.
unit_action() { # <start|stop|restart> <unit>
  local status=0
  timeout --foreground --kill-after="$UNIT_KILL_AFTER" "$UNIT_TIMEOUT" \
    systemctl --user "$1" "$2" || status=$?
  [ "$status" -eq 0 ] || unit_action_failed "$1" "$2" "$status"
}

mask_server() {
  SERVER_MASKED=1
  systemctl --user mask --runtime "$SERVER_SERVICE" >/dev/null 2>&1 || die "Could not hold back $SERVER_SERVICE"
}

unmask_server() {
  systemctl --user unmask --runtime "$SERVER_SERVICE" >/dev/null 2>&1 || return 1
  systemctl --user daemon-reload || return 1
  SERVER_MASKED=0
}

# --- image helpers -----------------------------------------------------------
unit_image() { # <unit file>: value of its Image= line
  sed -n 's/^[[:space:]]*Image[[:space:]]*=[[:space:]]*//p' "$1" | sed -n 's/[[:space:]]*$//; $p'
}

ensure_image() { # <image ref>
  if podman image exists "$1"; then
    info "Already pulled: $1"
    return
  fi
  info "Pulling $1"
  podman pull "$1" || die "Could not pull $1"
}

# Compares image IDs, because the name a container records for a tag@digest
# reference is not the string in the unit.
container_uses_image() { # <container> <image ref>
  local running wanted
  running="$(podman container inspect --format '{{.Image}}' "$1" 2>/dev/null)" || return 1
  wanted="$(podman image inspect --format '{{.Id}}' "$2")" || die "Could not inspect $2"
  [ "$running" = "$wanted" ]
}

# --- config helpers ----------------------------------------------------------
config_hash() { cat -- "$@" | sha256sum; }

config_is_current() { # <record file> <hash>
  [ -f "$1" ] && [ "$(<"$1")" = "$2" ]
}

# A record is removed before its services are stopped or (re)started, and
# written back only once the server is ready with these files. A run that fails
# half way therefore leaves no record, and the next one restarts.
record_applied_config() {
  ensure_dir "$STATE_DIR"
  builtin printf '%s\n' "$STACK_HASH" >"$STACK_RECORD"
  builtin printf '%s\n' "$SERVER_HASH" >"$SERVER_RECORD"
}

# --- API helpers -------------------------------------------------------------
json_field() { # <file> <dotted path>: prints the string value, or nothing
  python3 -I -c '
import json, sys
try:
    with open(sys.argv[1], encoding="utf-8") as handle:
        node = json.load(handle)
except (OSError, ValueError):
    node = None
for part in sys.argv[2].split("."):
    node = node.get(part) if isinstance(node, dict) else None
print(node if isinstance(node, str) else "")
' "$1" "$2"
}

# Sets HTTP_CODE and writes the body to $RESPONSE. -q and --noproxy keep a
# ~/.curlrc (which could enable tracing) or a proxy from seeing the key.
api() { # <method> <path> <key> [json body]
  local body="${4:-}" body_args=()
  [ -z "$body" ] || body_args=(-H 'Content-Type: application/json' --data @-)
  rm -f -- "$RESPONSE"
  HTTP_CODE="$(
    builtin printf '%s' "$body" |
      curl -q -sS --noproxy '*' --max-time "$HTTP_TIMEOUT" -X "$1" \
        -H @<(builtin printf 'X-API-Key: %s' "$3") "${body_args[@]}" \
        -o "$RESPONSE" -w '%{http_code}' "$SERVER_URL$2"
  )" || die "No response from $SERVER_URL$2"
}

# Reports only the status and the server's error code: a body may hold a key.
api_failure() { # <what failed>
  local code
  code="$(json_field "$RESPONSE" error.code | tr -cd 'A-Z_')"
  die "$1 failed: HTTP $HTTP_CODE ${code:-(no error code)}. See: journalctl --user -u $SERVER_SERVICE"
}

root_resource_exists() { # <path> <description>
  api GET "$1" "$ROOT_KEY"
  case "$HTTP_CODE" in
    "$HTTP_OK") return 0 ;;
    "$HTTP_NOT_FOUND") return 1 ;;
    *) api_failure "Looking up $2" ;;
  esac
}

server_is_ready() {
  local code
  code="$(curl -q -s --noproxy '*' --max-time 10 -o /dev/null -w '%{http_code}' "$SERVER_URL/ready")" || return 1
  [ "$code" = "$HTTP_OK" ]
}

ollama_answers() { podman exec "$OLLAMA_CONTAINER" ollama list >/dev/null 2>&1; }
ollama_has_model() { podman exec "$OLLAMA_CONTAINER" ollama show "$EMBEDDING_MODEL" >/dev/null 2>&1; }

wait_until() { # <description> <unit to look at on failure> <command...>
  local what="$1" unit="$2" attempt
  shift 2
  for ((attempt = 1; attempt <= WAIT_ATTEMPTS; attempt++)); do
    if "$@"; then return 0; fi
    sleep "$WAIT_DELAY"
  done
  die "$what did not happen after $WAIT_ATTEMPTS attempts. See: journalctl --user -u $unit"
}

wait_for_server() { wait_until "Server readiness" "$SERVER_SERVICE" server_is_ready; }

# --- 1. pack files -----------------------------------------------------------
# install -d gives missing parents mode 755 whatever the umask, but would also
# change the mode of a directory that is already there.
ensure_public_dir() { # <directory>
  [ -d "$1" ] || install -d -m 755 "$1"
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
require_commands() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null 2>&1 || die "$tool is not installed"
  done
}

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

# --- 5. units and images -----------------------------------------------------
check_unit_loaded() {
  local state
  state="$(unit_property "$1" LoadState)" || die "Could not query $1"
  case "$state" in
    loaded | masked) return 0 ;; # masked: left over from a killed run, undone later
    *) die "Quadlet did not generate $1 (state: ${state:-unknown}). Check: /usr/lib/podman/quadlet -dryrun -user" ;;
  esac
}

load_units_and_images() {
  local unit
  systemctl --user daemon-reload || die "systemctl --user daemon-reload failed"
  for unit in "$POD_SERVICE" "$SERVER_SERVICE" "$OLLAMA_SERVICE"; do
    check_unit_loaded "$unit"
  done
  ensure_image "$SERVER_IMAGE"
  ensure_image "$OLLAMA_IMAGE"
}

# --- 6. Ollama and the model -------------------------------------------------
stop_if_running() {
  if unit_is_running "$1"; then
    info "Stopping $1"
    unit_action stop "$1"
  fi
}

ensure_ollama() {
  local up=0
  if unit_is_running "$OLLAMA_SERVICE" && container_uses_image "$OLLAMA_CONTAINER" "$OLLAMA_IMAGE" &&
    config_is_current "$STACK_RECORD" "$STACK_HASH"; then
    up=1
  fi
  if [ "$up" -eq 1 ] && ollama_has_model; then
    info "Ollama is running and has $EMBEDDING_MODEL"
    return
  fi

  rm -f -- "$STACK_RECORD" "$SERVER_RECORD"
  stop_if_running "$SERVER_SERVICE"
  mask_server
  if [ "$up" -eq 0 ]; then
    # The pod is stopped too, so that a changed pod unit applies. It would not go
    # away with its containers: openviking.pod sets ExitPolicy=continue.
    stop_if_running "$POD_SERVICE"
    systemctl --user reset-failed "$POD_SERVICE" "$OLLAMA_SERVICE" >/dev/null 2>&1 || true
    unit_action start "$OLLAMA_SERVICE"
  fi
  wait_until "Ollama startup" "$OLLAMA_SERVICE" ollama_answers
  if ! ollama_has_model; then
    podman exec "$OLLAMA_CONTAINER" ollama pull "$EMBEDDING_MODEL" || die "Could not pull $EMBEDDING_MODEL"
  fi
}

# --- 7. server ---------------------------------------------------------------
server_is_current() {
  container_uses_image "$SERVER_CONTAINER" "$SERVER_IMAGE" &&
    config_is_current "$SERVER_RECORD" "$SERVER_HASH"
}

ensure_server() {
  # Unconditional: a run killed outright may have left the mask behind.
  unmask_server || die "Could not unmask $SERVER_SERVICE"
  if ! unit_is_running "$SERVER_SERVICE"; then
    rm -f -- "$SERVER_RECORD"
    systemctl --user reset-failed "$SERVER_SERVICE" >/dev/null 2>&1 || true
    unit_action start "$SERVER_SERVICE"
  elif ! server_is_current; then
    info "The server's image or configuration changed; restarting it"
    rm -f -- "$SERVER_RECORD"
    unit_action restart "$SERVER_SERVICE"
  fi
  wait_for_server
  record_applied_config
}

# --- 8. account and user key -------------------------------------------------
# A container keeps the secret it was created with, so after the Podman secret
# changed the server rejects the new key until it is restarted.
ensure_root_key_accepted() {
  api GET "$ACCOUNT_PATH" "$ROOT_KEY"
  [ "$HTTP_CODE" = "$HTTP_UNAUTHENTICATED" ] || return 0
  info "The server runs with an older root key; restarting it"
  unit_action restart "$SERVER_SERVICE"
  wait_for_server
  api GET "$ACCOUNT_PATH" "$ROOT_KEY"
  [ "$HTTP_CODE" != "$HTTP_UNAUTHENTICATED" ] ||
    die "The server rejects the root key even after a restart. Check root_api_key in $SERVER_CONF."
}

# Only a definite answer counts as "not valid": issuing a new key revokes the
# old one, so an unrelated server error must not lead there.
user_key_is_valid() { # <key>
  [[ "$1" =~ $USER_KEY_PATTERN ]] || return 1
  api GET "$WHOAMI_PATH" "$1"
  case "$HTTP_CODE" in
    "$HTTP_OK") [ "$(json_field "$RESPONSE" result.user)" = "$USER_ID" ] ;;
    "$HTTP_UNAUTHENTICATED") return 1 ;;
    *) api_failure "Checking the user key" ;;
  esac
}

ensure_account() {
  if root_resource_exists "$ACCOUNT_PATH" "account '$ACCOUNT_ID'"; then return 0; fi
  info "Creating account '$ACCOUNT_ID'"
  api POST "$ACCOUNTS_PATH" "$ROOT_KEY" "$ACCOUNT_BODY"
  [ "$HTTP_CODE" = "$HTTP_OK" ] || api_failure "Creating account '$ACCOUNT_ID'"
  rm -f -- "$RESPONSE" # holds the admin user's key, which nothing needs
}

issue_user_key() {
  if root_resource_exists "$USER_PATH" "user '$USER_ID'"; then
    info "User '$USER_ID' exists; issuing a new key (the previous one stops working)"
    api POST "$USER_KEY_PATH" "$ROOT_KEY" '{}'
  else
    info "Creating user '$USER_ID'"
    api POST "$USERS_PATH" "$ROOT_KEY" "$USER_BODY"
  fi
  [ "$HTTP_CODE" = "$HTTP_OK" ] || api_failure "Issuing a key for '$USER_ID'"
  USER_KEY="$(json_field "$RESPONSE" result.user_key)"
  rm -f -- "$RESPONSE"
  [[ "$USER_KEY" =~ $USER_KEY_PATTERN ]] || die "The server's response held no usable user key"
}

ensure_user_key() {
  local current=""
  ensure_root_key_accepted
  [ ! -f "$CLI_CONF" ] || current="$(json_field "$CLI_CONF" api_key)"
  if ! user_key_is_valid "$current"; then
    ensure_account
    issue_user_key
    return
  fi
  info "The key in $CLI_CONF is valid"
  if [ "$(json_field "$CLI_CONF" url)" != "$SERVER_URL" ]; then USER_KEY="$current"; fi
}

# --- 9. CLI binary -----------------------------------------------------------
remove_extract_container() {
  podman rm -f -v --ignore "$EXTRACT_CONTAINER" >/dev/null || return 1
  EXTRACTING=0
}

stage_file() { # <final path>: sets STAGED_FILE to a new mode-600 file beside it
  STAGED_FILE="$(mktemp "$1.XXXXXX")"
}

commit_staged_file() { # <final path>
  mv -f -- "$STAGED_FILE" "$1"
  STAGED_FILE=""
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

# --- 10. CLI config ----------------------------------------------------------
ensure_cli_config() {
  if [ -n "$USER_KEY" ]; then
    stage_file "$CLI_CONF"
    builtin printf '{"url":"%s","api_key":"%s","echo_command":false}\n' "$SERVER_URL" "$USER_KEY" >"$STAGED_FILE"
    commit_staged_file "$CLI_CONF"
    info "Wrote $CLI_CONF"
  fi
  chmod 600 "$CLI_CONF"
  user_key_is_valid "$(json_field "$CLI_CONF" api_key)" ||
    die "The server does not accept the key in $CLI_CONF"
  OPENVIKING_LANG=en OPENVIKING_CLI_CONFIG_FILE="$CLI_CONF" "$CLI_BIN" health >/dev/null ||
    die "ov health failed with $CLI_CONF"
}

# --- 11. smoke test ----------------------------------------------------------
run_smoke_test() {
  OPENVIKING_LANG=en PATH="$CLI_BIN_DIR:$PATH" "$CLI_BIN_DIR/ov-smoke" || die "ov-smoke failed"
}

# --- teardown ----------------------------------------------------------------
stop_stack() {
  local unit
  require_commands systemctl timeout podman
  for unit in "$SERVER_SERVICE" "$OLLAMA_SERVICE" "$POD_SERVICE"; do
    stop_if_running "$unit"
  done
}

delete_volumes() {
  local volume
  for volume in "${VOLUMES[@]}"; do
    if podman volume exists "$volume"; then
      podman volume rm "$volume" >/dev/null || die "Could not delete the volume $volume"
      info "Deleted $volume"
    fi
  done
}

# --- main --------------------------------------------------------------------
print_steps() { # <steps...>
  local step number=0
  log "Dry run: nothing is changed. Steps:"
  for step in "$@"; do
    number=$((number + 1))
    info "$number. ${step#*|}"
  done
}

run_steps() { # <steps...>
  local step
  start_session
  for step in "$@"; do
    log "${step#*|}"
    "${step%%|*}"
  done
}

require_count() { # <variable name> <value>
  [[ "$2" =~ $COUNT_PATTERN ]] || usage_error "$1 must be a whole number from 1 to 99999"
}

main() {
  local steps=("${SETUP_STEPS[@]}") finished="OpenViking is ready at $SERVER_URL"
  parse_args "$@"
  require_count "$WAIT_ATTEMPTS_VAR" "$WAIT_ATTEMPTS"
  require_count "$UNIT_TIMEOUT_VAR" "$UNIT_TIMEOUT"
  require_not_root
  if [ "$TEARDOWN" -eq 1 ]; then
    steps=("$STOP_STEP")
    finished="OpenViking is stopped. The root key stays in the keyring and in the Podman secret."
  fi
  if [ "$DELETE_VOLUMES" -eq 1 ]; then steps+=("$DELETE_VOLUMES_STEP"); fi
  if [ "$DRY_RUN" -eq 1 ]; then
    print_steps "${steps[@]}"
    return
  fi
  run_steps "${steps[@]}"
  success "$finished"
}

main "$@"
