"""Stand-in for every external service the knowledge-base pack's setup.sh talks to.

Installed under several names (podman, systemctl, secret-tool, curl, ss, ...);
the name it is called by selects the behaviour. All state is one JSON file, so a
test can arrange a situation, run the script and inspect the result. Anything the
model does not know exits with UNKNOWN, so an unexpected call fails the test.
"""

import json
import os
import sys
import time

UNKNOWN = 97
RUNNING, STOPPED, FAILED = "active", "inactive", "failed"
STARTING, STOPPING = "activating", "deactivating"
HANG_SECONDS = 60  # far longer than the timeout a test of a hung unit sets
POD = "openviking-pod.service"
SERVER = "openviking.service"
OLLAMA = "openviking-ollama.service"
AUTOSTART = "openviking-autostart.service"
LOGIN = "kb-tester"  # not a likely real login, so a hard-coded user name is noticed
SERVER_CTR, OLLAMA_CTR = "openviking", "openviking-ollama"
OV_STUB = "#!/bin/sh\nexport -p >>\"$STUB_DIR/env.log\"\nprintf 'ov %s lang=%s conf=%s\\n' \"$*\" \"$OPENVIKING_LANG\" \"$OPENVIKING_CLI_CONFIG_FILE\" >>\"$STUB_DIR/argv.log\"\n"

STATE_FILE = os.path.join(os.environ["STUB_DIR"], "state.json")


def event(state, text):
    state["events"].append(text)


# --- systemd -----------------------------------------------------------------
def start_server(state):
    if state["masked"]:
        return 1
    event(state, "server started" if state["model"] else "server started without model")
    state["units"][SERVER] = RUNNING
    state["containers"][SERVER_CTR] = {"image": state["pinned"][SERVER_CTR], "key": state["secret"]}
    return 0


def start_unit(state, unit):
    if state["units"][POD] != RUNNING:
        state["units"][POD] = RUNNING
        # The worst case the script defends against: without StartWithPod=false,
        # quadlet's pod service wants all of its containers.
        start_ollama(state)
        start_server(state)
    return start_server(state) if unit == SERVER else start_ollama(state)


def start_ollama(state):
    if state["units"][OLLAMA] != RUNNING:
        event(state, "ollama started")
    state["units"][OLLAMA] = RUNNING
    state["containers"][OLLAMA_CTR] = {"image": state["pinned"][OLLAMA_CTR]}
    return 0


def stop_unit(state, unit):
    event(state, f"stopped {unit}")
    for name in (SERVER, OLLAMA, POD) if unit == POD else (unit,):
        state["units"][name] = STOPPED
    return 0


def hang(state, unit, stuck=STARTING):
    """A start or stop that never finishes: the unit stays in between."""
    state["units"][unit] = stuck
    save(state)
    time.sleep(HANG_SECONDS)
    return 1


def systemctl(state, args):
    assert args[0] == "--user", args
    verb, rest = args[1], args[2:]
    if verb == "show":
        prop, unit = rest[0].removeprefix("--property="), rest[-1]
        if prop == "ActiveState":
            print(state["units"][unit])
        else:
            print("masked" if unit == SERVER and state["masked"] else state["load_state"])
        return 0
    if verb in ("mask", "unmask"):
        assert rest == ["--runtime", SERVER], rest
        state["masked"] = verb == "mask"
        return 0
    if verb == "is-enabled":
        assert rest == ["--quiet", AUTOSTART], rest
        return 0 if state["autostart"] else 1
    if verb == "enable":
        assert rest == [AUTOSTART], rest
        state["autostart"] = True
        event(state, "autostart enabled")
        return 0
    if verb in ("daemon-reload", "reset-failed"):
        return 0
    unit = rest[-1]
    if verb == "stop":
        assert rest[:-1] in ([], ["--no-block"]), rest
        if f"stop {unit}" in state["hang"] and not rest[:-1]:
            return hang(state, unit, STOPPING)
        return stop_unit(state, unit)
    assert verb in ("start", "restart") and rest == [unit], args
    if verb == "restart":
        stop_unit(state, unit)
    return hang(state, unit) if unit in state["hang"] else start_unit(state, unit)


# --- podman ------------------------------------------------------------------
def podman_secret(state, args):
    if args[0] == "exists":
        return 0 if state["secret"] is not None else 1
    if args[0] == "inspect":
        assert "--showsecret" in args
        print(state["secret"])
        return 0
    assert args == ["create", "--replace", "openviking-root-key", "-"], args
    state["secret"] = sys.stdin.read()
    event(state, "secret written")
    print("secret-id")
    return 0


def podman_image(state, args):
    ref = args[-1]
    if args[0] == "exists":
        return 0 if ref in state["images"] else 1
    print(f"id-of-{ref}")
    return 0


def podman_container(state, args):
    container = state["containers"].get(args[-1])
    if container is None:
        return 125
    print(f"id-of-{container['image']}")
    return 0


def podman_volume(state, args):
    if args[0] == "exists":
        return 0 if args[1] in state["volumes"] else 1
    state["volumes"].remove(args[1])
    return 0


def podman_exec(state, args):
    assert args[:2] == [OLLAMA_CTR, "ollama"], args
    if state["units"][OLLAMA] != RUNNING:
        return 125
    if args[2] == "list":
        state["ollama_delay"] -= 1
        return 0 if state["ollama_delay"] < 0 else 1
    if args[2] == "show":
        return 0 if state["model"] else 1
    assert args[2:] == ["pull", "nomic-embed-text"], args
    event(state, "model pulled")
    state["model"] = True
    return 0


def podman(state, args):
    verb, rest = args[0], args[1:]
    if verb == "pull":
        state["images"].append(rest[0])
        return 0
    if verb == "create":
        state["extracting"] = True
        event(state, f"cli extracted from {rest[-1]}")
        return 0
    if verb == "cp":
        with open(rest[1], "w", encoding="utf-8") as handle:
            handle.write(OV_STUB)
        return 0
    if verb == "rm":
        state["extracting"] = False
        return 0
    groups = {
        "secret": podman_secret,
        "image": podman_image,
        "container": podman_container,
        "volume": podman_volume,
        "exec": podman_exec,
    }
    return groups[verb](state, rest)


# --- keyring, ports, files ---------------------------------------------------
def busctl(state, args):
    assert args == [
        "--user", "call", "org.freedesktop.secrets", "/org/freedesktop/secrets",
        "org.freedesktop.Secret.Service", "SearchItems", "a{ss}", "2",
        "service", "openviking", "type", "root-key",
    ], args
    item = '"/org/freedesktop/secrets/collection/login/1"'
    if " ".join(args[-4:]) not in state["keyring"]:
        print("aoao 0 0")
    elif state["keyring_dismissed"]:
        print(f"aoao 0 1 {item}")
    else:
        print(f"aoao 1 {item} 0")
    return 0


def secret_tool(state, args):
    if state["keyring_error"]:
        print("secret-tool: keyring is locked", file=sys.stderr)
        return 1
    attrs = " ".join(arg for arg in args[1:] if not arg.startswith("--"))
    if args[0] == "store":
        state["keyring"][attrs] = sys.stdin.read()
        event(state, "root key stored")
        return 0
    if attrs not in state["keyring"] or state["keyring_dismissed"]:
        return 1
    sys.stdout.write(state["keyring"][attrs])
    return 0


def login_name(state, args):
    assert args == ["-un"], args
    print(LOGIN)
    return 0


def ss(state, args):
    if state["port_taken"] or state["units"][POD] == RUNNING:
        print("LISTEN 0 4096 127.0.0.1:1933 0.0.0.0:*")
    return 0


def rm(state, args):
    """Deletes only inside the test's own directory; anything else is a failure."""
    import shutil
    from pathlib import Path

    sandbox = Path(STATE_FILE).parent.parent.resolve()
    assert args[0] in ("-f", "-rf") and args[1] == "--", args
    for path in map(Path, args[2:]):
        assert sandbox in path.resolve().parents, path
        if path.is_dir() and args[0] == "-rf":
            shutil.rmtree(path)
        else:
            path.unlink(missing_ok=True)
    return 0


def ov_smoke(state, args):
    assert not args and os.environ["OPENVIKING_LANG"] == "en"
    event(state, "smoke test ran")
    return 0


# --- the server's HTTP API ---------------------------------------------------
def error(status, code, state):
    # Real errors never echo keys; this one does, to prove bodies are not shown.
    return status, {"status": "error", "error": {"code": code, "message": state["secret"]}}


def ok(result):
    return 200, {"status": "ok", "result": result}


def new_key(state, user):
    state["issued"] += 1
    key = f"bG9jYWw.{user}.c2VjcmV0{state['issued']:04d}"
    state["accounts"]["local"][user] = key
    state["all_keys"].append(key)
    return key


def whoami(state, key):
    for users in state["accounts"].values():
        for user, user_key in users.items():
            if key == user_key:
                return ok({"initialized": True, "user": user})
    return error(401, "UNAUTHENTICATED", state)


def create_account(state, body):
    placeholder = body["settings"]["vlm"]
    assert placeholder["model"] == "none"
    assert placeholder["credentials"][0]["api_base"] == "http://127.0.0.1:9/v1"
    state["accounts"][body["account_id"]] = {}
    event(state, "account created")
    return ok({"user_key": new_key(state, body["admin_user_id"])})


def admin(state, method, path, body):
    account = state["accounts"].get("local")
    if (method, path) == ("POST", ""):
        return create_account(state, body)
    if account is None:
        return error(404, "NOT_FOUND", state)
    if (method, path) == ("GET", "/local"):
        return ok({"account_id": "local"})
    if (method, path) == ("POST", "/local/users"):
        assert body == {"user_id": LOGIN, "role": "user"}, body
        event(state, "user created")
        return ok({"user_key": new_key(state, LOGIN)})
    if LOGIN not in account:
        return error(404, "NOT_FOUND", state)
    if (method, path) == ("GET", f"/local/users/{LOGIN}"):
        return ok({"user_id": LOGIN, "role": "user"})
    assert (method, path) == ("POST", f"/local/users/{LOGIN}/key"), (method, path)
    event(state, "user key regenerated")
    return ok({"user_key": new_key(state, LOGIN)})


def route(state, method, path, key, body):
    if path == "/ready":
        state["ready_delay"] -= 1
        return (200 if state["ready_delay"] < 0 else 503), {}
    if path in state["http_errors"]:
        return error(state["http_errors"][path], "INTERNAL", state)
    if path == "/api/v1/system/status":
        return whoami(state, key)
    if key != state["containers"][SERVER_CTR]["key"]:
        return error(401, "UNAUTHENTICATED", state)
    return admin(state, method, path.removeprefix("/api/v1/admin/accounts"), body)


def option(args, name, default=None):
    return args[args.index(name) + 1] if name in args else default


def read(path):
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def write_reply(path, reply):
    """The reply may hold a key, so nobody else may be able to read the file."""
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(reply, handle)
    if path != os.devnull:
        assert os.stat(path).st_mode & 0o077 == 0, f"reply file is not private: {path}"


def curl(state, args):
    assert args[0] == "-q" and option(args, "--noproxy") == "*", args
    if state["units"][SERVER] != RUNNING:
        return 7
    key = ""
    for flag, value in zip(args, args[1:]):
        if flag == "-H" and value.startswith("@"):
            key = read(value[1:]).removeprefix("X-API-Key: ")
    body = json.loads(sys.stdin.read()) if "--data" in args else None
    path = args[-1].removeprefix("http://127.0.0.1:1933")
    status, reply = route(state, option(args, "-X", "GET"), path, key, body)
    write_reply(option(args, "-o"), reply)
    print(status, end="")
    if path == state["interrupt_at"]:
        save(state)
        import signal

        os.killpg(0, signal.SIGTERM)
    return 0


# --- entry point -------------------------------------------------------------
COMMANDS = {
    "systemctl": systemctl,
    "podman": podman,
    "secret-tool": secret_tool,
    "busctl": busctl,
    "curl": curl,
    "ss": ss,
    "id": login_name,
    "rm": rm,
    "ov-smoke": ov_smoke,
}


def save(state):
    with open(STATE_FILE, "w", encoding="utf-8") as handle:
        json.dump(state, handle)


def main():
    name, args = sys.argv[1], sys.argv[2:]
    state = json.loads(read(STATE_FILE))
    call = " ".join([name, *args])
    if any(call.startswith(prefix) for prefix in state["fail"]):
        return 1
    try:
        code = COMMANDS[name](state, args)
    except (AssertionError, KeyError, IndexError) as exc:
        print(f"stub: unexpected call: {call}: {exc!r}", file=sys.stderr)
        return UNKNOWN
    save(state)
    return code


if __name__ == "__main__":
    sys.exit(main())
