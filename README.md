# Pulse

A Farcaster Mini App reaction game — hit the lime arc, nail the gold center for perfects, stack combos, survive with 3 lives.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Publish to Farcaster

See the step-by-step guide in the chat / below.

### Quick publish checklist

1. Deploy to a stable HTTPS domain (Vercel recommended)
2. Put your real domain in `public/.well-known/farcaster.json` (or use a hosted manifest redirect)
3. Enable Developer Mode → sign `accountAssociation` for that exact domain
4. Preview the live URL in Farcaster Mini App tools
5. Cast the URL so people can open / save the app
