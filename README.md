# Frame Review Studio

A browser workspace for reviewing local video. Capture frames, add timecoded notes, and export a contact sheet, review manifest, or WebVTT captions. Video files stay in the browser.

## Run locally

Use Node.js 22 or newer. Run `npm install`, then `npm run dev` and open `http://127.0.0.1:8787`. Use `npm run build` to generate the Worker and `npm test` to check the caption and manifest functions.

## Cloudflare deployment

Run `npm run build`, then `npx cf deploy`. Authenticate the Cloudflare CLI with an account permitted to deploy Workers. The app has no storage bindings or paid API dependencies.

The build also generates `docs/index.html` for GitHub Pages. The static demo supports the browser workspace. MCP requires the Worker deployment.

## MCP

POST JSON-RPC requests to `/mcp`. The server supports initialization, tool discovery, `build_vtt` and `review_manifest`. The tools accept timed text and notes supplied by the caller. Media stays local to the browser.

## License

MIT. See [LICENSE](LICENSE).
