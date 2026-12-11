"""Local server for development: like `python3 -m http.server`, but tells the browser not to cache,
so every reload shows the latest files. Run from anywhere: python3 scripts/serve.py [port]"""
import functools, http.server, pathlib, sys

class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
root = pathlib.Path(__file__).resolve().parent.parent   # serve the site folder, wherever this is run from
handler = functools.partial(NoCache, directory=str(root))
print(f"Serving {root.name} at http://localhost:{port}")
http.server.ThreadingHTTPServer(("127.0.0.1", port), handler).serve_forever()
