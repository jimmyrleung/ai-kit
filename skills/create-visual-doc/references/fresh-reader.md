# Fresh reader

A subagent that has never seen the document plays its reader. Fill the brackets from the brief, and add
nothing that explains the document. Include real Day-1 scenarios AND Day-14 lookup queries (a contact, an
error message, a command, a domain term), including the mistake that causes the most harm. Write the right
answers in the brief before you run it, and keep them out of the prompt.

## The whole document (explainer, handbook or reference)

```text
You play a reader who has never seen this page. Tell me what you understand, where you get lost, and how
useful it feels to read and return to. A polite report is useless; a precise one is useful.

Who you are: [role, what you know, what you do not know, how well you read the language]. Stay in this
role. Any term or diagram that needs outside knowledge without inline help or a glossary entry is a finding.

The page: [address, or PDF if printed]. Read it in [language] at both 1366x768 and 1920x1080.

How to read: use a browser as a person does, with screenshots, scrolling, clicks and Ctrl+F, in your own
new tab. Close it at the end. Do not read the source, run scripts or edit files. About 25 tool calls are
enough.

1. First screen only: what question does the page answer? What is the answer? Does the opening feel calm
   and informative, or oversized/theatrical?
2. Diagrams and motion: step through [the main interactive diagrams]. For each step, note what happens and
   whether the explanation stays readable without rushing. Flag any animation that feels unnecessary or
   any diagram with clipped/overlapping labels.
3. Term support: for each of these names, find its explanation (inline, tooltip popover or Glossary) and
   say what it does in this example. Flag any term missing or hard to reach if you jump straight to the
   middle of the page: [the names to explain].
4. Real situations: what do you do or say, exactly, in each situation? Name the text or diagram that
   decided it: [three to five situations].
5. Day-14 lookup test: imagine returning two weeks later needing ONLY these three items — [one contact/owner,
   one error message or gotcha, one specific command/setting]. Record how many seconds/scrolls/clicks each
   took and whether anything was hidden behind collapsed rows.
6. Reading comfort & usefulness ratio: at 1920x1080 and 1366x768, do fonts, headings and diagrams feel calm
   to read for 20 minutes, or oversized/aggressive? Would you actually bookmark and reuse this page?
7. Without looking, answer in three sentences: [the reader's question].

Report your answers concisely. List every place where you got lost, had to click too much, saw oversized or
clipped UI, or first understood something wrong — quote the exact words or diagram part, say what happened,
and rate it: blocker, slowed me down, or minor. List any contradictions between text, diagrams and code.
```

## A guide to follow (executable walkthrough + Day-14 lookup)

Prepare an empty folder and copies of any files the guide tells the reader to clone or download. Freeze a
copy of the page so it does not change during the test.

```text
You play a person who follows this guide for the first time, then returns to it two weeks later as a
reference. We want to know if a real developer could actually work from it. Be direct and precise.

Who you are: [role, what you know, what you do not know, how well you read the language].

Your task: reach [the goal of the guide] using ONLY this page: [address].
Your own values: [a made-up case, different from the example on the page].
Your folder: [path, and what is already in it]. Work only there. Do not delete anything.

Do all local file work for real, exactly as shown. You cannot reach [external systems and people]. At those
points write whom you would contact, through which channel, what message you would send, what you expect
back, and whether the guide told you enough. Then use these invented answers and continue: [answers].
Halfway through, reload the page to verify your personalized values persist.

Use only the page. Record any outside knowledge you had to supply. Use a browser in your own new tab and
close it at the end.

Report:
1. First screen only: what is this guide for, what is the biggest trap/wait time, and what do you do first?
2. Step by step: done, done with a guess, or stuck. For each guess, quote the guide and say what was missing.
3. Every command or file check that failed or surprised you, with its output.
4. End-state audit: any leftover example values, broken placeholders or wrong settings in your folder.
5. Day-14 lookup test: using only the page (Ctrl+F, top nav, error lookup or Glossary), how fast did you
   find [two error messages / failure symptoms], [one contact/lead time], and [two domain terms]? Flag
   anything hidden behind clicks or accordions.
6. Reading comfort & diagrams: at 1366x768 and 1920x1080, did typography and diagrams feel calm and helpful,
   or oversized/distracting? Did each interactive diagram clarify a real mechanic?
7. Could you start this build for real tomorrow? Score 0 to 10, naming the biggest gap that cost points.
```

## Re-checking repaired parts

Always use a fresh subagent: the first reader already knows the answers. Give it screenshots of the repaired
parts in the **other language**, the same persona, and only the situations or lookups that failed.
