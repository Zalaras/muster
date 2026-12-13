// The pop-out page's composition root (kb:adr/reader-popout-is-a-second-page) — a second
// Vite entry, not a hash route inside `index.html`'s own composition root. Builds the same
// `App` + `WsClient` shape `main.ts` does; there is no masthead, rail, banner or any other
// feature here. `mountStandaloneReader` (features/reader.ts) owns finding `#reader-host`,
// choosing the unknown-session notice over a real reader, and mounting the reader's root —
// this module only builds `app`, registers the reader/theme/update-restart/connection
// controllers and the client, and starts the tick.
//
// `onSessionRemoved`/`onUsage`/`onTerminals`/`onProtocolMismatch` are deliberately not
// wired — no feature on this page reads any of them — but `onUpdate`/`onHelloArrived` are
// (`popoutWsHandlers`, wsapp.ts), so an open pop-out reloads after an update restart like the
// dashboard. It has no banner, so the restart banner and `Updated to` confirmation go unread.
import { createApp } from "./app";
import { mountStandaloneReader } from "./features/reader";
import { parseStandaloneQuery } from "./popout/link";
import { bootPopout } from "./popout/start";
import { popoutWsHandlers } from "./wsapp";

const target = parseStandaloneQuery(location.search);
const app = createApp();
const reader = mountStandaloneReader(app, target);

if (reader) bootPopout(app, popoutWsHandlers);
