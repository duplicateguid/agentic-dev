# shellcheck shell=bash
#
# Output helpers, constants and run state shared by setup.sh and the other files
# here. setup.sh sources it first; it sets strict mode and guards the key
# variables before that.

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

require_commands() {
  local tool
  for tool in "$@"; do
    command -v "$tool" >/dev/null 2>&1 || die "$tool is not installed"
  done
}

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
