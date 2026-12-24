<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-dark.png">
    <img src="brand/logo-full.png" width="420" alt="Hintling">
  </picture>
</p>

Hintling is a small furry pet that sits in the corner of your Mac and helps you learn data structures and algorithms. It asks questions instead of giving answers, and it only uses topics you already know.

## What it does

- **Works beside your own editor.** It reads the code in front of you, such as LeetCode in a browser, and points at a line with its own cursor.
- **Gives hints as questions.** Written hints come first. An AI can help after that, if you agree to send your code.
- **Keeps solutions inside what you know.** Two people can get two different, correct answers to the same problem. If a faster way needs a new topic, it names that topic.
- **Teaches what you don't know.** There are short lessons and quick tests for 27 topics.
- **Finds the mistake before it asks.** The AI works out what goes wrong first, and any question that gives it away is thrown out.
- **Helps you go faster.** Once your code is accepted, it offers to lead you to a faster way, one question at a time, with only the topics you know.
- **Remembers how it went.** History shows each question, the hints it gave, and whether you solved it or saw the answer.
- **Has its own practice page.** Five problems with a Python editor that works without internet.

## Run it

You need a Mac with Apple silicon, Node 24 and Apple's command line tools.

```bash
npm install
npm start
```

Reading your editor needs Screen Recording permission. The reading happens on your Mac, and pictures are never saved.

### AI hints (optional)

```bash
npm run key      # asks for a Groq, Grok or Gemini key, and keeps it in server/.env
npm run server   # runs the AI server on this Mac only
```

Without a key, the written hints still work.

## How it is built

| Folder | What is in it |
|---|---|
| `electron/` | The Mac app: windows, menu, the pet's cursor |
| `src/` | The 3D pet, the dashboard and the hand-drawn style |
| `engine/` | Topics, lessons, problems, hints, and turning a screen into code |
| `native/` | A Swift helper that reads text from the window in front |
| `server/` | The only code that talks to the AI |
| `tests/` | Run with `npm test` |

Plain code decides what you know, which solution fits and which hint may be shown. The AI only suggests questions, and each one is checked before you see it.

## Limits

- Mac only, and it is an early version.
- Reading code from a screen is not perfect. In a test on 16 drawn screens it got about 98% of the characters right.
- Two questions are a quick check, not proof that you have mastered a topic.

Built with the help of Claude.
