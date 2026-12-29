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
# The steps and helpers are in lib/, which is sourced and never installed.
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
# in ACCOUNT_BODY, in lib/common.sh (model "none", dummy key, closed local
# port), satisfies that check; nothing ever answers behind it.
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

# An inherited CDPATH could send a relative path to another directory.
SCRIPT_DIR="$(CDPATH='' cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/lib/common.sh"
source "$SCRIPT_DIR/lib/files.sh"
source "$SCRIPT_DIR/lib/keys.sh"
source "$SCRIPT_DIR/lib/services.sh"
source "$SCRIPT_DIR/lib/api.sh"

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
