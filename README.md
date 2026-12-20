# Frame Review Studio

A browser workspace for reviewing local video. Capture frames, add timecoded notes, and export a contact sheet, review manifest, or WebVTT captions. Video files stay in the browser.

## Run locally

Use Node.js 22 or newer. Run `npm install`, then `npm run dev` and open `http://127.0.0.1:8787`. Use `npm run build` to generate the Worker and `npm test` to check the caption and manifest functions.

## Cloudflare deployment

Run `npm run build`, then `npx cf deploy`. Authenticate the Cloudflare CLI with an account permitted to deploy Workers. The app has no storage bindings or paid API dependencies.

The build also generates `docs/index.html` for GitHub Pages. The static demo supports the browser workspace. MCP requires the Worker deployment.

## MCP

POST JSON-RPC requests to `/mcp`. The server supports initialization, tool discovery, `build_vtt` and `review_manifest`. The tools accept timed text and notes supplied by the caller. Media stays local to the browser.

## Paid exports

The browser workspace and the two MCP tools are free. The Worker also offers a US$3 review export containing WebVTT, JSON notes, a spreadsheet CSV, a caption synchronized timeline and an HTML report. The report identifies overlapping caption cues. `GET /payments` describes payment options.

Send `POST /v1/review-pack` with a JSON object containing `notes` and `cues` arrays. The endpoint uses x402 USDC on Base. For Stripe, send the same JSON to `POST /v1/checkout`, open the returned checkout URL, then send the original JSON to `POST /v1/stripe-review-pack` with the returned session ID in the `stripe-checkout-session` header. Delivery verifies the paid session, amount, currency, product and report hash with Stripe. Configure `STRIPE_SECRET_KEY` for the intended Stripe account before enabling checkout.

Manual ETH or EVM, Bitcoin, Interac and PayPal details are listed by `/payments`. Arrange manual delivery separately. Manual transfers do not automatically unlock reports. The static GitHub Pages demo does not provide the Worker payment endpoints.

## License

MIT. See [LICENSE](LICENSE).
