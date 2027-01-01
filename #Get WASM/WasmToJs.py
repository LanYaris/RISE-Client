# WasmToJs.py
import base64, json, pathlib

HERE = pathlib.Path(__file__).resolve().parent
p = HERE / "H2000.wasm"
if not p.exists():
    raise FileNotFoundError(f"找不到 {p}，请确认 H2000.wasm 与脚本同目录")

b = p.read_bytes()
b64 = base64.b64encode(b).decode()
out = "window.RISE_WASM_B64 = " + json.dumps(b64) + ";\n"
(HERE / "H2000.wasm.js").write_text(out, encoding="utf-8")
print(f"OK: {p} ({len(b)} bytes) -> H2000.wasm.js ({len(out)} chars)")