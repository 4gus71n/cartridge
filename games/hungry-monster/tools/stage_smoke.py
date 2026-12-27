# Game-local helper. Serve export/web and run web_smoke against ?fed=N (stage jump). argv: export_dir out_dir fed steps.json
import functools, http.server, subprocess, sys, threading
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=sys.argv[1]))
threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{srv.server_address[1]}/index.html?fed={sys.argv[3]}"
sys.exit(subprocess.call([sys.executable, "/Users/agustinlarghi/cartridge/tools/web_smoke.py", url, sys.argv[2], sys.argv[4]]))
