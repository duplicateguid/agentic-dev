# shellcheck shell=bash
#
# Steps 8 and 10: the server's API, the account, the user key and the CLI's config.
# Sourced by setup.sh. A response may hold a key, so its body is never printed.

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

wait_for_server() { wait_until "Server readiness" "$SERVER_SERVICE" server_is_ready; }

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
