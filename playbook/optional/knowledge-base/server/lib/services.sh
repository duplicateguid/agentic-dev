# shellcheck shell=bash
#
# Steps 5 to 7 and the teardown: the systemd units, the images, Ollama and the
# server. Sourced by setup.sh.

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

# --- wait helpers ------------------------------------------------------------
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
