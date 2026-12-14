"""Hold a POSIX advisory lock until the caller closes stdin.

Usage: host-lock.py <dir> [max] [connect]
  max      how many Muse jobs may run at once (1..3, default 1). Takes the first free slot:
           muse-host.lock, muse-host.2.lock, then muse-host.3.lock. Prints "locked <slot>". Exit 75 when all are busy.
  connect  instead wait (up to 60s) for muse-connect.lock, so only one job signs in at a time and a
           sign-in refresh never races another job's. Prints "locked 1". Exit 75 on timeout.
"""
import fcntl
import os
import signal
import stat
import sys

directory = sys.argv[1]
max_slots = 1
if len(sys.argv) > 2 and sys.argv[2] in ("1", "2", "3"):
    max_slots = int(sys.argv[2])
connect = len(sys.argv) > 3 and sys.argv[3] == "connect"
os.makedirs(directory, mode=0o700, exist_ok=True)
info = os.lstat(directory)
if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
    sys.exit(78)

# The caller releases this lock by closing its pipe, including on process death.
for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
    signal.signal(sig, signal.SIG_IGN)

directory_fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)


def open_lock(name):
    lock = os.fdopen(os.open(name, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK,
                             0o600, dir_fd=directory_fd), "r+b")
    info = os.fstat(lock.fileno())
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        sys.exit(78)
    return lock


if connect:
    lock = open_lock("muse-connect.lock")
    signal.signal(signal.SIGALRM, lambda *_: sys.exit(75))
    signal.alarm(60)
    fcntl.flock(lock.fileno(), fcntl.LOCK_EX)
    signal.alarm(0)
    print("locked 1", flush=True)
    sys.stdin.buffer.read()
    sys.exit(0)

for slot in range(1, max_slots + 1):
    lock = open_lock("muse-host.lock" if slot == 1 else "muse-host.%d.lock" % slot)
    try:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        lock.close()
        continue
    print("locked %d" % slot, flush=True)
    sys.stdin.buffer.read()
    sys.exit(0)
sys.exit(75)
