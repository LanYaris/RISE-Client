// _sse/rise_wasi.js
(function () {
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function loadRiseModule() {
    if (!window.RISE_WASM_B64) throw new Error("RISE_WASM_B64 未加载");
    return await WebAssembly.compile(b64ToBytes(window.RISE_WASM_B64));
  }

  async function runRiseWasi(wasmModule, stdinText) {
    let stdinBytes = enc.encode(stdinText);
    let stdinPos = 0;
    const stdoutChunks = [], stderrChunks = [];
    let exitCode = 0, instance;

    const dv = () => new DataView(instance.exports.memory.buffer);
    const mem = () => new Uint8Array(instance.exports.memory.buffer);

    function iovWrite(iovsPtr, iovsLen, nwPtr, target) {
      const d = dv(), m = mem();
      let total = 0;
      for (let i = 0; i < iovsLen; i++) {
        const ptr = d.getUint32(iovsPtr + i * 8, true);
        const len = d.getUint32(iovsPtr + i * 8 + 4, true);
        target.push(m.slice(ptr, ptr + len));
        total += len;
      }
      d.setUint32(nwPtr, total, true);
      return 0;
    }

    function iovRead(iovsPtr, iovsLen, nrPtr) {
      const d = dv(), m = mem();
      let total = 0;
      for (let i = 0; i < iovsLen; i++) {
        const ptr = d.getUint32(iovsPtr + i * 8, true);
        const len = d.getUint32(iovsPtr + i * 8 + 4, true);
        const remain = stdinBytes.length - stdinPos;
        if (remain <= 0) break;
        const take = Math.min(len, remain);
        m.set(stdinBytes.subarray(stdinPos, stdinPos + take), ptr);
        stdinPos += take;
        total += take;
      }
      d.setUint32(nrPtr, total, true);
      return 0;
    }

    const wasi = {
      args_get: () => 0,
      args_sizes_get: (a, b) => { const d = dv(); d.setUint32(a, 0, true); d.setUint32(b, 0, true); return 0; },
      environ_get: () => 0,
      environ_sizes_get: (a, b) => { const d = dv(); d.setUint32(a, 0, true); d.setUint32(b, 0, true); return 0; },
      clock_res_get: (id, p) => { dv().setBigUint64(p, 1000000n, true); return 0; },
      clock_time_get: (id, prec, p) => { dv().setBigUint64(p, BigInt(Date.now()) * 1000000n, true); return 0; },
      fd_write: (fd, iovs, len, nw) => {
        if (fd === 1) return iovWrite(iovs, len, nw, stdoutChunks);
        if (fd === 2) return iovWrite(iovs, len, nw, stderrChunks);
        return 0;
      },
      fd_read: (fd, iovs, len, nr) => (fd === 0 ? iovRead(iovs, len, nr) : 0),
      fd_close: () => 0,
      fd_seek: () => 70,
      fd_tell: (fd, p) => { dv().setBigUint64(p, 0n, true); return 0; },
      fd_sync: () => 0,
      fd_datasync: () => 0,
      fd_renumber: () => 0, // 补齐：解决 Import #10 fd_renumber
      fd_fdstat_get: (fd, p) => {
        const m = mem(), d = dv();
        for (let i = 0; i < 24; i++) m[p + i] = 0;
        d.setUint8(p, 2); // character device
        return 0;
      },
      fd_fdstat_set_flags: () => 0,
      fd_fdstat_set_rights: () => 0,
      fd_filestat_get: (fd, p) => {
        const m = mem();
        for (let i = 0; i < 64; i++) m[p + i] = 0;
        return 0;
      },
      fd_filestat_set_size: () => 0,
      fd_filestat_set_times: () => 0,
      fd_prestat_get: () => 8,        // EBADF
      fd_prestat_dir_name: () => 8,
      fd_pread: () => 0,
      fd_pwrite: () => 0,
      fd_advise: () => 0,
      fd_allocate: () => 0,
      path_open: () => 44,            // ENOENT
      path_filestat_get: () => 44,
      path_filestat_set_times: () => 44,
      path_create_directory: () => 44,
      path_remove_directory: () => 44,
      path_unlink_file: () => 44,
      path_rename: () => 44,
      path_link: () => 44,
      path_symlink: () => 44,
      path_readlink: () => 44,
      proc_exit: (code) => { exitCode = code; throw new Error("WASI_EXIT:" + code); },
      proc_raise: () => 0,
      sched_yield: () => 0,
      random_get: (p, len) => { crypto.getRandomValues(mem().subarray(p, p + len)); return 0; },
      poll_oneoff: () => 0,
      sock_recv: () => 8,
      sock_send: () => 8,
      sock_shutdown: () => 0,
      sock_accept: () => 8,
    };

    const imports = { wasi_snapshot_preview1: wasi, wasi_unstable: wasi, env: {} };

    if (wasmModule instanceof WebAssembly.Module) {
      instance = await WebAssembly.instantiate(wasmModule, imports);
    } else {
      const r = await WebAssembly.instantiate(wasmModule, imports);
      instance = r.instance || r;
    }

    try { instance.exports._start(); }
    catch (e) { if (!String(e.message).startsWith("WASI_EXIT:")) throw e; }

    const concat = chunks => {
      const total = chunks.reduce((a, b) => a + b.length, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { out.set(c, off); off += c.length; }
      return out;
    };

    return {
      exitCode,
      stdout: dec.decode(concat(stdoutChunks)),
      stderr: dec.decode(concat(stderrChunks)),
    };
  }

  window.RISE_WASI = { loadRiseModule, runRiseWasi };
})();