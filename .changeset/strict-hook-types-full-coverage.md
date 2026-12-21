---
"rooks": patch
---

Improve TypeScript typesafety across hooks without breaking changes (remove explicit `any`/`Function` annotations, preserve callback tuple arity and contravariant constraints, accept React 18/19 nullable `RefObject` inputs, add explicit return types, and replace unsafe non-null assertions) and raise test coverage to 100% across statements, branches, functions, and lines.
