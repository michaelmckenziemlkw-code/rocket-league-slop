"""Exercise the 3104 launcher with a private HOME and simulated user crontab.

Run on Linux as a regular user with the deployment tools in PATH.
Uses only a local Git object database, loopback and an isolated tmux socket.
"""
import contextlib
import ctypes
import fcntl
import json
import os
from pathlib import Path
import re
import shutil
import signal
import socket
import subprocess as sp
import sys
import tempfile
import time
import urllib.request

HOST = "127.0.0.1"
ROOT = Path(__file__).resolve().parents[1]
GIT = ["git", "-C", str(ROOT)]
CRON = """#!/bin/bash
set -eu
file="$HOME/table"
case "$1" in
  -l)
    if [[ -f $HOME/forbidden ]]; then echo 'access denied' >&2; exit 1; fi
    if [[ ! -e $file ]]; then echo "no crontab for $(id -un)" >&2; exit 1; fi
    cat "$file"
    if [[ -e $HOME/race ]]; then echo '# edited' >> "$file"; unlink "$HOME/race"; fi ;;
  "$HOME"/.apex-surprise/boot-setup.*/after)
    if [[ -f $HOME/failed ]]; then exit 1; fi
    cp "$1" "$file"
    echo 'save' >> "$HOME/writes"
    if [[ -f $HOME/mismatch ]]; then echo '# unexpected' >> "$file"; fi ;;
  *) exit 99 ;;
esac
"""
SERVICE = """#!/bin/bash
set -eu
case "$*" in
  'is-enabled cron.service') [[ ! -e $HOME/disabled ]] && echo enabled ;;
  'is-active cron.service') [[ ! -e $HOME/inactive ]] && echo active ;;
  *) exit 98 ;;
esac
"""


def run(cmd, ok=True, **kwargs):
    r = sp.run(cmd, stdout=sp.PIPE, stderr=sp.PIPE, timeout=40, **kwargs)
    if ok != (r.returncode == 0):
        raise RuntimeError((r.returncode, cmd, r.stdout[-300:], r.stderr[-300:]))
    return r.stdout.decode().strip()


def check(value, title):
    if not value:
        raise AssertionError(title)
    print("ok", title, flush=True)


def exercise(home, script, web):
    base = home / ".apex-surprise"
    repo = home / "repo"
    table = home / "table"
    runner = base / "boot.sh"
    private = home / "bin"
    private.mkdir()
    for name, body in (("crontab", CRON), ("systemctl", SERVICE)):
        path = private / name
        path.write_text(body)
        path.chmod(0o700)
    env = dict(HOME=str(home), PATH=str(private) + ":" + os.environ["PATH"],
               GIT_ALLOW_PROTOCOL="file", GIT_CONFIG_NOSYSTEM="1", LC_ALL="C")
    run(["git", "init", "--quiet", repo], env=env)
    objects = run(GIT + ["rev-parse", "--path-format=absolute", "--git-common-dir"])
    (repo / ".git/objects/info/alternates").write_text(objects + "/objects\n")
    # Neither a network nor a remote is configured in the disposable repository.
    for tool in ("crontab", "systemctl"):
        if shutil.which(tool, path=env["PATH"]) != str(private / tool):
            raise RuntimeError("Expected a local test command for " + tool)

    def invoke(*args, ok=True, data=script):
        return run(["/bin/bash", "-s", "--", str(repo), HOST, *args],
                   ok=ok, env=env, input=data, cwd=home)

    def pid():
        value = run(["tmux", "-S", str(base / "mux"), "list-panes", "-a",
                     "-F", "#{pane_pid}"], env=env)
        return int(value)

    def stop():
        p = pid()
        release = (base / "current").resolve()
        if (p <= 1 or release.parent != base or not re.fullmatch(r"release\.[A-Za-z0-9]{8}", release.name)
                or Path(f"/proc/{p}/cwd").resolve() != release
                or Path(f"/proc/{p}/exe").resolve() != Path(shutil.which("node", path=env["PATH"])).resolve()):
            raise RuntimeError("Test process identity mismatch")
        os.kill(p, signal.SIGUSR2)
        for _ in range(100):
            if not Path(f"/proc/{p}/exe").is_file() and not run(["ss", "-H", "-ltn", "sport = :3104"]):
                time.sleep(0.25)
                return
            time.sleep(0.08)
        raise TimeoutError("test server did not stop")

    def verify():
        client = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        with client.open("http://127.0.0.1:3104/health", timeout=3) as response:
            state = json.load(response)
        t = state["selfTest"]
        return state["revision"] == web and state["ready"] and t["sync"] and t["resume"]

    def boot(ok=True):
        line = table.read_text().splitlines()[0]
        if line != f"@reboot /usr/bin/env -i HOME={home} /bin/bash {runner}":
            raise RuntimeError("Unexpected boot command")
        return run(["/bin/sh", "-c", line.split(" ", 1)[1]], ok=ok,
                   cwd="/", env={"PATH": "/usr/bin:/bin", "HOME": str(home)})

    def enable(ok=True):
        return invoke("--enable-boot", ok=ok)

    original = b"# unchanged\nSHELL=/bin/sh\nMAILTO=\"\"\n@reboot /bin/true\n\n"
    invoke()
    initial = pid()
    target = os.readlink(base / "current")
    check(verify(), "normal release starts in its own session")
    invoke("--check-boot", ok=False)
    for reason in ("disabled", "inactive", "forbidden"):
        marker = home / reason
        marker.touch()
        enable(False)
        marker.unlink()
        check(not table.exists() and not runner.exists(), "preserve state when " + reason)

    enable()
    check(table.read_text().count("@reboot") == 1 and pid() == initial,
          "install user job from empty table without restart")
    check(runner.stat().st_mode & 0o777 == 0o700, "owner-only runner")
    job = table.read_bytes()
    writes = home / "writes"
    stamp = runner.stat().st_mtime_ns
    invoke("--check-boot")
    enable()
    boot()
    check(table.read_bytes() == job and writes.read_text() == "save\n" and
          runner.stat().st_mtime_ns == stamp and pid() == initial,
          "registration and live boot are idempotent")
    check(not any(s in runner.read_text() for s in ("kill -", "crontab", "update-ref",
          "git fetch", "install_release", "kill-session", "npm ", "sudo ")),
          "offline runner has no update, scheduling or stop path")
    clean = runner.read_bytes()
    runner.write_bytes(clean + b'echo unexpected > "$HOME/should-not-run"\n')
    invoke("--check-boot", ok=False)
    check(not (home / "should-not-run").exists(), "unexpected boot script rejected before execution")
    runner.write_bytes(clean)
    invoke("--disable-boot")
    check(table.read_bytes() == b"" and verify() and pid() == initial,
          "disable without interrupting the game")

    table.write_bytes(original)
    (home / "failed").touch()
    enable(False)
    (home / "failed").unlink()
    check(table.read_bytes() == original, "crontab write failure leaves prior jobs intact")
    (home / "race").touch()
    enable(False)
    check(table.read_bytes() == original + b"# edited\n", "a competing edit cancels the write")
    table.write_bytes(job + job + original)
    enable(False)
    invoke("--disable-boot", ok=False)
    check(table.read_bytes() == job + job + original, "ambiguous schedules left intact")
    table.write_bytes(original)
    (home / "mismatch").touch()
    enable(False)
    (home / "mismatch").unlink()
    check(table.read_bytes().endswith(b"# unexpected\n"), "mismatched readback detected")

    table.write_bytes(original)
    enable()
    check(table.read_bytes() == job + original, "unrelated jobs and assignments preserved exactly")
    invoke("--disable-boot")
    check(table.read_bytes() == original, "disable removes only our entry")
    enable()
    with (base / "boot-setup.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        enable(False)
    check(pid() == initial, "setup lock protects concurrent maintenance")
    if shutil.which("shellcheck"):
        run(["shellcheck", "-S", "warning", runner])
        print("ok generated script ShellCheck")
    stop()
    invoke("--check-boot", ok=False)
    check(not run(["ss", "-H", "-ltn", "sport = :3104"]), "check-only mode cannot launch")
    with socket.socket() as other:
        other.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        other.bind((HOST, 3104))
        other.listen()
        boot(False)
        check(other.getsockname()[1] == 3104 and "occupied" in (base / "boot.log").read_text(),
              "foreign listener survives")
    asset = base / "current/site/app.js"
    data = asset.read_bytes()
    asset.write_bytes(data + b"\n")
    boot(False)
    check("content changed" in (base / "boot.log").read_text(), "altered client refused")
    asset.write_bytes(data)
    sentinel = home / "sentinel"
    sentinel.write_text("unchanged")
    mux = base / "mux"
    mux.unlink(missing_ok=True)
    mux.symlink_to(sentinel)
    boot(False)
    check(sentinel.read_text() == "unchanged", "socket symlink refused")
    mux.unlink()
    with socket.socket(socket.AF_UNIX) as stale:
        stale.bind(str(mux))
    boot()
    check(verify() and pid() != initial and target == os.readlink(base / "current"),
          "cold start with stale tmux socket and empty environment")
    after = pid()
    invoke()
    check(pid() == after and verify(), "ordinary updater recognizes the recovered session")
    check(not list(base.glob("boot-setup.????????")) and
          table.read_bytes() == job + original, "private crontab copies cleaned up")
    stop()


def main():
    if len(sys.argv) > 2:
        raise SystemExit("Usage: python3 scripts/check-boot.py [path/to/start-surprise.sh]")
    for tool in ("tmux", "node", "ip", "ss", "curl", "git", "flock"):
        if not shutil.which(tool):
            raise SystemExit("Missing " + tool)
    if os.getuid() == 0 or run(["ss", "-H", "-ltn", "sport = :3104"]):
        raise SystemExit("Use a regular user on a test host with TCP 3104 free.")
    script = (Path(sys.argv[1]).read_bytes() if len(sys.argv) == 2 else
              sp.check_output(GIT + ["show", "origin/apex-next:scripts/start-surprise.sh"]))
    web = re.search(rb"^revision=([0-9a-f]{40})$", script, re.M).group(1).decode()
    run(GIT + ["cat-file", "-e", web + "^{commit}"])
    if ctypes.CDLL(None).prctl(36, 1, 0, 0, 0):
        raise RuntimeError("Cannot reap detached test children")
    with tempfile.TemporaryDirectory(prefix="boot3104.") as tmp:
        home = Path(tmp)
        try:
            exercise(home, script, web)
        except BaseException:
            log = home / ".apex-surprise/boot.log"
            if log.is_file():
                print(log.read_text())
            raise
        finally:
            mux = home / ".apex-surprise/mux"
            if mux.is_socket() and not mux.is_symlink():
                sp.run(["tmux", "-S", str(mux), "kill-server"], capture_output=True)
            with contextlib.suppress(ChildProcessError):
                for _ in range(60):
                    if not os.waitpid(-1, os.WNOHANG)[0]:
                        time.sleep(.05)


if __name__ == "__main__":
    main()
