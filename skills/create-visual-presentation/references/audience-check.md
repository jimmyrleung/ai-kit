# Audience and presenter rehearsal check

A subagent that has never seen the presentation plays both an audience member on a shared screen and a
presenter rehearsing the deck. Fill the brackets from the brief without explaining the deck.

```text
You play an audience member watching this presentation on a shared screen, plus a presenter stepping through
it live. Be direct and precise; polite feedback hides problems.

Who you are: [audience role, what you already know, what you care about, language].

The deck: [address]. Inspect it in [language] at both 1366x768 and 1920x1080, in Light and Dark themes.

How to check: use a browser in your own new tab and close it at the end. Do not read source code or edit
files. Walk the whole deck using keyboard controls (ArrowRight / Space / ArrowLeft / G overview / optional
N speaker notes) and try every live Q&A switch on stage.

1. Opening beat (3-second test): what is this talk about, and what is the core claim? Does the whole beat
   fit cleanly in the viewport without scrolling or clipping?
2. Beat-by-beat pacing: step through every beat. For each beat, write one sentence: what did the visual
   make obvious, and did anything feel cluttered, wordy (too much prose for a slide), oversized/clipped, or
   confusing?
3. Presenter control: did any animation race ahead automatically while you were reading? Did ArrowRight,
   Space, ArrowLeft and the beat overview work reliably at every step?
4. Live Q&A switches: try each interactive toggle on stage ([list expected Q&A scenarios]). Did the visual
   immediately prove the answer without breaking layout?
5. Mid-deck switch: halfway through, toggle EN/PT and Light/Dark. Did you stay on the exact same beat and
   scenario state with crisp readability?
6. Closing leave-behind: without hearing a speaker, summarize the 3 main takeaways from the deck alone.

Report concisely. List every defect (clipped SVG text, beat overflowing 1366x768, unreadable contrast on
Light/Dark, wordy beat, broken key control, stale translation) rated as blocker, distracting, or minor.
```

## Re-checking repaired beats

Use a fresh subagent with screenshots of the repaired beats in the **other language** and the same audience
persona.
