"""Hold a POSIX advisory lock until the caller closes stdin."""
import fcntl
import os
import signal
import stat
import sys

directory = sys.argv[1]
os.makedirs(directory, mode=0o700, exist_ok=True)
info = os.lstat(directory)
if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
    sys.exit(78)

# The caller releases this lock by closing its pipe, including on process death.
for sig in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
    signal.signal(sig, signal.SIG_IGN)

directory_fd = os.open(directory, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
with os.fdopen(os.open("muse-host.lock", os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW | os.O_NONBLOCK,
                       0o600, dir_fd=directory_fd), "r+b") as lock:
    info = os.fstat(lock.fileno())
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
        sys.exit(78)
    try:
        fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        sys.exit(75)
    print("locked", flush=True)
    sys.stdin.buffer.read()
