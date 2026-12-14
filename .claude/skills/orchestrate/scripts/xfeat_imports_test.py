#!/usr/bin/env python3
import importlib.util
import os
import unittest

_spec = importlib.util.spec_from_file_location(
    "xfeat", os.path.join(os.path.dirname(__file__), "xfeat-imports.py"))
xf = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(xf)

OWNERS = {
    "web/src/render/notes.ts": "notes",
    "web/src/features/notes.ts": "notes",
    "web/src/features/notesview.ts": "notes",
    "web/src/features/connectionhealth.ts": "connection",
    "web/src/features/restart.ts": "lifecycle",
    "web/src/features/groupscopy.ts": "groups",
    "web/src/reader/markdown.ts": "reader",
    "web/src/markdown/render.ts": "reader",
    "web/src/app.ts": "connection",
    "web/src/protocol/session.ts": "connection",
    "web/src/reader/find.ts": "reader,reader-find",
}
FOLDERS = {"reader": {"reader"}, "markdown": {"reader", "notes"}}


class Verdict(unittest.TestCase):
    def test_cases(self):
        rows = [
            # importer, target, reported owner (None = fine)
            ("web/src/render/notes.ts", "web/src/reader/markdown.ts", "reader"),     # the renderer case
            ("web/src/features/notesview.ts", "web/src/features/connectionhealth.ts", "connection"),
            ("web/src/features/restart.ts", "web/src/features/groupscopy.ts", "groups"),
            ("web/src/render/notes.ts", "web/src/markdown/render.ts", None),       # listed user of the owner
            ("web/src/features/notes.ts", "web/src/features/notesview.ts", None),  # same feature
            ("web/src/features/notes.ts", "web/src/app.ts", None),                 # root platform module
            ("web/src/features/notes.ts", "web/src/protocol/session.ts", None),    # platform folder
            ("web/src/features/notes.ts", "web/src/popout/start.ts", None),        # folder with no guide
            ("web/src/features/notes.ts", "web/src/reader/find.ts", "reader,reader-find"),  # several owners
            ("web/src/reader/find.ts", "web/src/reader/markdown.ts", None),        # one of its owners is listed
        ]
        for importer, target, want in rows:
            with self.subTest(importer=importer, target=target):
                self.assertEqual(xf.verdict(importer, target, OWNERS, FOLDERS), want)


class Edges(unittest.TestCase):
    def test_only_added_edges_count(self):
        exists = lambda p: p in {"web/src/reader/markdown.ts", "web/src/app.ts"}
        base = 'import { app } from "../app";\n'
        head = base + 'import { renderMarkdown } from "../reader/markdown";\n'
        new = xf.added(xf.edges_in("web/src/render/notes.ts", head, exists),
                       xf.edges_in("web/src/render/notes.ts", base, exists))
        self.assertEqual(new, [("web/src/render/notes.ts", 2, "web/src/reader/markdown.ts")])

    def test_type_and_reexport_imports_count(self):
        exists = lambda p: p == "web/src/reader/markdown.ts"
        text = 'import type { X } from "../reader/markdown";\nexport { y } from "../reader/markdown";\n'
        self.assertEqual(len(xf.edges_in("web/src/render/notes.ts", text, exists)), 2)

    def test_tests_are_not_source(self):
        self.assertFalse(xf.is_source("web/src/render/notes.test.ts"))
        self.assertTrue(xf.is_source("web/src/render/notes.ts"))


if __name__ == "__main__":
    unittest.main()
