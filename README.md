<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo-full-dark.png">
    <img src="brand/logo-full.png" width="420" alt="Hintling">
  </picture>
</p>

Hintling is a small furry pet that sits in the corner of your Mac and helps you learn data structures and algorithms. It leads you to working code one small step at a time, and it only uses topics you already know.

## What it does

- **Works beside your own editor.** It reads the code in front of you, such as LeetCode in a browser, and points at a line with its own cursor.
- **Teaches in steps.** Each step says what to do and why, with small real numbers. If you are stuck, it says exactly what to write. If you are still stuck, it shows the code for that one part and why it works.
- **Follows you.** It sees when a step is written and opens the next one. "I did it" checks a step, and it is fine to write it in your own way.
- **Answers questions.** Click the pet and type anything, such as "why a set?".
- **Keeps solutions inside what you know.** Two people can get two different, correct answers to the same problem. If a faster way needs a new topic, it names that topic.
- **Teaches what you don't know.** There are short lessons and quick tests for 27 topics.
- **Fixes mistakes first.** Wrong syntax, such as `for i of range(5)` in Python, is explained before anything else, with an example of how it looks.
- **Helps you go faster.** Once your code is accepted, it offers to lead you to a faster way, step by step.
- **Remembers how it went.** History shows each question, the steps and answers you got, and whether you solved it or saw the answer.
- **Takes as much room as you like.** Drag the pet's top left edge to make it smaller.
- **Has its own practice page.** Five problems with a Python editor that works without internet.

## Run it

You need a Mac with Apple silicon, Node 24 and Apple's command line tools.

```bash
npm install
npm start
```

Reading your editor needs Screen Recording permission. The reading happens on your Mac, and pictures are never saved.

### AI steps and answers (optional)

```bash
npm run key      # asks for a Groq, Grok or Gemini key, and keeps it on this Mac
npm run server   # only to try the online version. The app asks the AI by itself
```

Without a key, the steps for the five practice problems still work, and other questions get a general way to solve them. Your code is only sent to the AI after you say yes.

## How it is built

| Folder | What is in it |
|---|---|
| `electron/` | The Mac app: windows, menu, the pet's cursor |
| `src/` | The 3D pet, the dashboard and the hand-drawn style |
| `engine/` | Topics, lessons, problems, steps, and turning a screen into code |
| `native/` | A Swift helper that reads text from the window in front |
| `server/` | The only code that talks to the AI |
| `tests/` | Run with `npm test` |

Plain code decides what you know, which solution fits, which step you are on and when you are stuck. For problems without written steps, the AI plans the finished code and splits it. The app then checks that every line belongs to a step, and that no step needs a topic you don't know. It does not run the AI's code, so a plan can still be wrong.

## Limits

- Mac only, and it is an early version.
- Reading code from a screen is not perfect. In a test on 16 drawn screens it got about 98% of the characters right.
- Two questions are a quick check, not proof that you have mastered a topic.

Built with the help of Claude.
