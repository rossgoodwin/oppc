package org.oppc.desk;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * One program running on its own pseudo-terminal, through the ptybridge
 * helper. Output arrives on a background thread and goes to a Listener in
 * chunks; input, resizes and signals go out as small framed messages.
 */
final class Session {
    interface Listener {
        void onOutput(Session s, byte[] data, int len);
        void onExit(Session s, int code);
    }

    final String id;
    private final Process process;
    private final OutputStream toBridge;
    private volatile boolean closed;

    Session(String id, Userland rt, List<String> argv, String cwd, int rows, int cols,
            Map<String, String> env, final Listener listener) throws IOException {
        this.id = id;
        List<String> cmd = new ArrayList<String>();
        cmd.add(rt.ptyBridge().getAbsolutePath());
        cmd.add(String.valueOf(rows));
        cmd.add(String.valueOf(cols));
        cmd.add(cwd);
        cmd.addAll(argv);
        ProcessBuilder pb = new ProcessBuilder(cmd);
        pb.directory(new File(cwd).isDirectory() ? new File(cwd) : rt.files);
        pb.redirectErrorStream(true);
        Map<String, String> pe = pb.environment();
        pe.clear();
        pe.putAll(env);
        process = pb.start();
        toBridge = process.getOutputStream();
        final InputStream fromBridge = process.getInputStream();
        final Session self = this;
        Thread reader = new Thread(new java.lang.Runnable() {
            public void run() {
                byte[] buf = new byte[32768];
                try {
                    int n;
                    while ((n = fromBridge.read(buf)) > 0) listener.onOutput(self, buf, n);
                } catch (IOException ignored) {
                    // program ended
                }
                int code = -1;
                try {
                    code = process.waitFor();
                } catch (InterruptedException ignored) {
                }
                closed = true;
                listener.onExit(self, code);
            }
        }, "oppc-session-" + id);
        reader.setDaemon(true);
        reader.start();
    }

    synchronized void write(byte[] data) {
        int off = 0;
        while (off < data.length) {
            int len = Math.min(60000, data.length - off);
            byte[] frame = new byte[3 + len];
            frame[0] = 'd';
            frame[1] = (byte) (len >> 8);
            frame[2] = (byte) len;
            System.arraycopy(data, off, frame, 3, len);
            send(frame);
            off += len;
        }
    }

    synchronized void resize(int rows, int cols) {
        send(new byte[]{'r', 0, 4, (byte) (rows >> 8), (byte) rows, (byte) (cols >> 8), (byte) cols});
    }

    synchronized void signal(int sig) {
        send(new byte[]{'k', 0, 1, (byte) sig});
    }

    void close() {
        if (closed) return;
        closed = true;
        try {
            toBridge.close(); // the bridge hangs up the program
        } catch (IOException ignored) {
        }
        process.destroy();
    }

    private void send(byte[] frame) {
        if (closed) return;
        try {
            toBridge.write(frame);
            toBridge.flush();
        } catch (IOException ignored) {
        }
    }
}
