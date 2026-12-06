/*
 * ptybridge: run a program on a fresh pseudo-terminal and relay it over pipes.
 *
 * The Android app cannot open a pty from Java without native code, so it
 * starts this small static helper instead:
 *
 *   ptybridge ROWS COLS CWD PROGRAM [ARGS...]
 *
 * stdin carries framed messages from the app:
 *   'd' <u16 len> <bytes>        keyboard input, written to the pty
 *   'r' <u16 len=4> <rows u16> <cols u16>   window resize
 *   'k' <u16 len=1> <signal u8>  send a signal to the foreground job
 * stdout carries raw terminal output.
 * The helper exits with the child's exit status.
 *
 * Built static against musl (see build-native.sh), so it runs on any
 * 64-bit ARM Android phone without depending on the system libc.
 */
#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <poll.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/wait.h>
#include <termios.h>
#include <unistd.h>

static int write_all(int fd, const unsigned char *buf, size_t n) {
    while (n > 0) {
        ssize_t w = write(fd, buf, n);
        if (w < 0) {
            if (errno == EINTR || errno == EAGAIN) continue;
            return -1;
        }
        buf += w;
        n -= (size_t)w;
    }
    return 0;
}

static void set_size(int fd, int rows, int cols) {
    struct winsize ws;
    memset(&ws, 0, sizeof ws);
    ws.ws_row = (unsigned short)rows;
    ws.ws_col = (unsigned short)cols;
    ioctl(fd, TIOCSWINSZ, &ws);
}

int main(int argc, char **argv) {
    if (argc < 5) {
        fprintf(stderr, "usage: ptybridge ROWS COLS CWD PROGRAM [ARGS...]\n");
        return 2;
    }
    int rows = atoi(argv[1]), cols = atoi(argv[2]);
    const char *cwd = argv[3];

    int master = posix_openpt(O_RDWR | O_NOCTTY | O_CLOEXEC);
    if (master < 0 || grantpt(master) < 0 || unlockpt(master) < 0) {
        perror("ptybridge: openpt");
        return 3;
    }
    char *slave_name = ptsname(master);
    if (!slave_name) {
        perror("ptybridge: ptsname");
        return 3;
    }

    /* Start from sane cooked-mode settings with UTF-8 input. */
    struct termios tio;
    if (tcgetattr(master, &tio) == 0) {
        tio.c_iflag |= IUTF8 | ICRNL | IXANY;
        tio.c_iflag &= ~IXON;
        tio.c_oflag |= OPOST | ONLCR;
        tio.c_lflag |= ICANON | ECHO | ECHOE | ECHOK | ISIG | IEXTEN;
        tio.c_cc[VERASE] = 0x7f;
        tcsetattr(master, TCSANOW, &tio);
    }
    set_size(master, rows, cols);

    pid_t pid = fork();
    if (pid < 0) {
        perror("ptybridge: fork");
        return 3;
    }
    if (pid == 0) {
        setsid();
        int slave = open(slave_name, O_RDWR);
        if (slave < 0) _exit(127);
        ioctl(slave, TIOCSCTTY, 0);
        dup2(slave, 0);
        dup2(slave, 1);
        dup2(slave, 2);
        if (slave > 2) close(slave);
        if (cwd && *cwd && chdir(cwd) != 0) { /* stay in the current directory */ }
        signal(SIGPIPE, SIG_DFL);
        signal(SIGINT, SIG_DFL);
        signal(SIGCHLD, SIG_DFL);
        execv(argv[4], &argv[4]);
        fprintf(stderr, "Could not start %s: %s\r\n", argv[4], strerror(errno));
        _exit(127);
    }

    signal(SIGPIPE, SIG_IGN);

    unsigned char inbuf[8192];
    size_t inlen = 0;
    unsigned char outbuf[16384];
    int stdin_open = 1;

    for (;;) {
        struct pollfd fds[2];
        int nfds = 0;
        fds[nfds].fd = master;
        fds[nfds].events = POLLIN;
        nfds++;
        if (stdin_open) {
            fds[nfds].fd = 0;
            fds[nfds].events = POLLIN;
            nfds++;
        }
        int r = poll(fds, (nfds_t)nfds, -1);
        if (r < 0) {
            if (errno == EINTR) continue;
            break;
        }

        if (fds[0].revents & (POLLIN | POLLHUP | POLLERR)) {
            ssize_t n = read(master, outbuf, sizeof outbuf);
            if (n > 0) {
                if (write_all(1, outbuf, (size_t)n) < 0) break;
            } else if (n == 0 || (n < 0 && errno != EINTR && errno != EAGAIN)) {
                break; /* EIO: the program closed its terminal */
            }
        }

        if (stdin_open && nfds > 1 && (fds[1].revents & (POLLIN | POLLHUP | POLLERR))) {
            ssize_t n = read(0, inbuf + inlen, sizeof inbuf - inlen);
            if (n <= 0) {
                if (n < 0 && errno == EINTR) continue;
                stdin_open = 0; /* app went away: hang up the program */
                kill(-pid, SIGHUP);
                continue;
            }
            inlen += (size_t)n;
            size_t off = 0;
            while (inlen - off >= 3) {
                unsigned char type = inbuf[off];
                size_t len = ((size_t)inbuf[off + 1] << 8) | inbuf[off + 2];
                if (inlen - off - 3 < len) break;
                unsigned char *p = inbuf + off + 3;
                if (type == 'd') {
                    write_all(master, p, len);
                } else if (type == 'r' && len == 4) {
                    set_size(master, (p[0] << 8) | p[1], (p[2] << 8) | p[3]);
                    kill(-pid, SIGWINCH);
                } else if (type == 'k' && len == 1) {
                    pid_t fg = tcgetpgrp(master);
                    kill(fg > 0 ? -fg : -pid, p[0]);
                }
                off += 3 + len;
            }
            memmove(inbuf, inbuf + off, inlen - off);
            inlen -= off;
            if (inlen == sizeof inbuf) inlen = 0; /* malformed: drop */
        }
    }

    int status = 0;
    waitpid(pid, &status, 0);
    if (WIFEXITED(status)) return WEXITSTATUS(status);
    if (WIFSIGNALED(status)) return 128 + WTERMSIG(status);
    return 0;
}
