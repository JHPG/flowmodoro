# Applet instances share a state file, not a service

The panel runs one applet instance per monitor and none of them owns the timer, so
they share the phase through a small file in `$XDG_RUNTIME_DIR/flowmodoro/` (the
Flatpak is granted that directory, so the path is the same inside and outside the
sandbox) and ring each notification through a one-shot marker file next to it. A D-Bus service or a socket would do the same job and were rejected: they
cost a daemon, a name and a lifecycle, and the file already survives a panel restart,
clears on logout, and needs no cleanup code. The cost of the file is that reads happen
by polling once a second, so watch the wakeups before reaching for inotify.
