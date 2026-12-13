import { createApp } from "./app";
import { mountNotePage } from "./features/notespage";
import { parseNoteQuery } from "./popout/link";
import { bootPopout } from "./popout/start";
import { noteWindowWsHandlers } from "./wsapp";

const app = createApp();

mountNotePage(app, parseNoteQuery(location.search));
bootPopout(app, noteWindowWsHandlers);
