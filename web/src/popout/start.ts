import type { App } from "../app";
import { createConnectionState } from "../features/connection";
import { initTheme } from "../features/theme";
import { initUpdateRestart } from "../features/updaterestart";
import { WsClient, type WsClientHandlers, wsUrl } from "../ws";
import type { WsAppConnection } from "../wsapp";

export function bootPopout(
  app: App,
  handlers: (app: App, connection: WsAppConnection) => WsClientHandlers,
): void {
  initTheme(app);
  initUpdateRestart(app);

  setInterval(app.render, 1000);
  app.render();

  const connection = createConnectionState(app, () => app.render());
  new WsClient(wsUrl("/ws"), handlers(app, connection)).start();
}
