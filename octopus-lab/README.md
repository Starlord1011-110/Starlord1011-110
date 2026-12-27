# Octopus Lab

A coding practice app built with the artwork and sounds from `Octopus eats fish.sb3`.

- **Lessons:** Eight challenges covering sequences, directions, loops, debugging, variables, conditions, and nested loops.
- **Sandbox:** Edit an underwater map and write your own program using blocks or text.
- **Play game:** Control the octopus, collect fish, and avoid divers at three difficulty levels.

## Run locally

From the repository root:

```sh
python3 -m http.server 8000 --directory octopus-lab
```

Open http://localhost:8000. The app is a static site and needs no build step or dependencies.

## Tests

With Node.js 22 or later:

```sh
node --test octopus-lab/tests/engine.test.js
```

Progress and drafts are saved in the browser's local storage.
