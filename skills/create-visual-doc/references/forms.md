# Forms and figures

How to choose the right visual language, structural form, custom diagrams and reference layer for a reader.

## Reader: visual artifacts they already trust

| Reader | Show |
| --- | --- |
| Engineers | Layered architecture blueprints, sequence/signal traces, code/YAML cutaways, metrics, CIDR/config visualizers, exact CLI commands and outputs |
| Operations and on-call | Alert chains, escalation ladders, failure-mode matrices, commands and exact symptoms/fixes |
| Product and management | Side-by-side options on one case, timelines, cost/wait trade-offs, crisp async one-pager |
| Support and sales | Customer words, annotated screens, exact response templates, symptom-to-action tables |
| People new to the subject | One concrete everyday example, clear visual metaphors, plain definitions + inline glossary |

## Form: how the reader moves

| Form | How it works | Best for | Weak when |
| --- | --- | --- | --- |
| Step-by-step handbook | Compact overview + architecture mental model, then numbered open steps with live personalization and visible traps | Building, onboarding, configuring or migrating something over days/weeks | Pure conceptual overview with no actions |
| Layered explainer (beginner → deep) | Levels that build depth progressively: mental model → interactive system map → animated flow → simulator/comparison → under-the-hood cards → glossary | Understanding a complex system end-to-end and revisiting details later | Reader needs an executable runbook first |
| Interactive system atlas | Explorable bespoke map paired with one coupled inspector panel (plain + technical depth), followed by focused scenario/reference sections | Architecture onboarding, ownership boundaries, dependency maps | Strict step order matters more than topology |
| Model / lab to operate | Concrete scenario with live controls (thresholds, CIDR, budgets, failure toggles) showing cause and effect directly | Trade-offs, limits, capacity rules, "why this setting matters" | No reliable rule stands behind the model |
| Side-by-side comparison | Parallel options or wrong-vs-right cutaways on the exact same real case with differences highlighted | Choices, migrations, common misconfiguration traps | Only one path exists |
| Annotated real artifact | Real config, YAML, screen, log or message with inline callouts and marked lines | Learning to read or edit something that already exists | No real artifact exists |
| Field guide / troubleshooting manual | Enters by symptom, error string or contact owner and lands directly on root cause + exact fix | Operations, Day-14 debugging, team reference | Reader needs foundational context first |

Use one primary form and mix individual figures from others where they teach faster. For live, stage-by-stage
screen-share talks or single-beat decks, use `create-visual-presentation` instead.

## Figure: what shows the idea

| The reader asks | Show |
| --- | --- |
| What is it, in one look? | Compact visual overview in five labelled parts or fewer |
| How are layers/parts structured? | Bespoke 2.5D strata, cutaway or topology SVG paired with one coupled inspector (plain + technical) |
| What happens, and in what order? | Animated signal/flow SVG (curved paths + travelling packet) paired with a persistent clickable step list |
| How does it fail? | Interactive failure toggle on the same diagram (broken crimson path, blocked gate, silent detour) + exact error string |
| Why does this limit or threshold matter? | Small interactive lab (slider/toggles on a curve, CIDR splitter, budget bar) showing safe vs broken zones |
| Where do we lose time? | Proportional timeline separating active work from waiting/approval bottlenecks |
| Which option or placement is right? | Side-by-side wrong vs right cutaway with the exact diff highlighted |
| What does it look like for real? | Real command, file excerpt (line-numbered with marked edits), message or output |
| What does this term mean? | Inline dotted-underline tooltip popover + searchable/filterable Glossary card |

A crisp table is the right figure for exact values, contacts or error-to-fix lookups. A 2–3 column card grid
is ideal for parallel concepts, analogies or under-the-hood nuances.

## Page rhythm and ergonomic layout

- **Calm reading scale:** `15–17px` body (`16px` root), capped headings (`h1` ~34–44px, `h2` ~24–32px),
  `60–72ch` prose, `~1080–1180px` container. Never scale root `font-size` linearly with `vw`.
- **Natural breathing room, no voids:** separate sections clearly with borders or moderate padding, without
  `100vh` splash walls or giant empty gaps that force endless scrolling.
- **One coupled companion panel — never a crammed dashboard:** pairing a diagram with **one** inspector,
  step rail or synced code panel beside or directly below it keeps cause and explanation together cleanly.
  Never lock 3+ competing panes (sidebar + live board + diagram + search + forms) into one fixed screen.
- **Keep core content open:** primary steps, copyable blocks, contacts, lead times and critical gotchas
  stay visibly open and searchable (`Ctrl+F`). Use `<details>` only for optional deep dives or long raw
  boilerplate, and never nest `<details>`.

## Craft diagrams with presence

Elevate key SVG diagrams above plain uniform text boxes while keeping them readable and restrained:

- **Distinct silhouettes and spatial depth:** give different roles distinct shapes (elevated 2.5D beveled
  strata plates, cylinders for databases, shields/octagons for gates and routers, capsules for states,
  handsets/devices where literal). Use subtle elevation shadows in Light mode and restrained active-node
  glow (not neon overload) in Dark mode.
- **Bespoke inline stroke icons:** simple, crisp 16–20px vector icons inside diagram nodes help readers
  recognize parts before reading text.
- **Expressive curved paths and earned motion:** route curved Bézier wires with directional arrows. When
  sequence or failure propagation matters, animate a luminous signal packet smoothly along the SVG path
  (`getPointAtLength` + `requestAnimationFrame` or Web Animations) with Play / Pause / Prev / Next / Speed
  and a **persistent clickable step list** — never ephemeral autoplay captions that vanish while reading.
  Open in a useful resting state and honor `prefers-reduced-motion: reduce`.
- **Static visuals for static ideas:** naming rules, checklists, contacts and comparisons do not need a
  player bar; give them crisp annotated schematics, cards or tables.
- **Geometry discipline:** check SVG bounding boxes in both English and Portuguese so no translated label
  clips or overlaps a box or wire. Stack or wrap cleanly on narrow screens rather than shrinking text
  below legibility.

## Build the reference layer

- **Visible sticky phase bar:** show 4–7 direct section links (including Glossary), a thin scroll progress
  line, and `EN`/`PT` + `Auto`/`Light`/`Dark` switches in one clean single-row bar.
- **Inline term tooltips + searchable Glossary:** wrap unfamiliar or internal domain terms in subtle
  interactive triggers (hover, tap, keyboard focus, `Escape` to close, viewport-clamped popover with a jump
  to the full Glossary) and provide a searchable, category-filterable Glossary section at the bottom.
- **Contacts, wait times and error lookup:** when people, approvals or production errors are part of the
  story, put them in a scannable quick-reference table/list (`Ctrl+F` friendly) as well as inline where
  each step hits them.

## Make a working guide succeed

For documents readers follow while building or setting up something:

- **Live personalization once:** let the reader enter their own names/values once, persist them in
  `localStorage` under a document-specific key, validate critical formats live, badge example mode clearly,
  and update every message, command, config snippet and SVG label live.
- **Complete actions:** show who owns the step, exact copyable text/command/excerpt (with marked lines to
  edit), expected output, and exact failure symptoms + fixes right at that action.
- **Test commands and code on a copy:** verify copyable commands, rename scripts and configs against a
  made-up case and check that zero example leftovers remain.

## Starting points

Study how strong interactive pages balance clarity, craft and usefulness (borrow mechanics, never text,
code, images or brand):

| Page | Study it for |
| --- | --- |
| [Anatomia do Harness](https://neyltonbenjamim.com.br/estudos/Anatomia%20do%20Harness.html) | Calm `17px` reading scale, progressive beginner→advanced levels, interactive map + 2-level side inspector, clickable loop transcript synced with diagram, interactive budget model, inline term tooltips + searchable glossary |
| [Clean Architecture](https://neyltonbenjamim.com.br/estudos/clean-architecture-claude-fable.html) | Distinct color-coded layers, interactive rings + info card, step-through request flow with synced code panel right underneath, wrong-vs-right dependency toggle |
| [Load Balancing](https://samwho.dev/load-balancing/) | Small simulation growing one rule at a time; inline color cues matching diagram parts |
| [Mechanical Watch](https://ciechanow.ski/mechanical-watch/) | Complex mechanism explained part by part with tactile interactive visuals |
| [Introduction to the A* Algorithm](https://www.redblobgames.com/pathfinding/a-star/introduction.html) | Same map side-by-side across methods so only the difference stands out |
| [An Interactive Guide to Flexbox](https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/) | Compact interactive lab right beside every concept |
| [Decision Trees](https://mlu-explain.github.io/decision-tree/) | Crisp visual state change paired with short prose |
| [The Evolution of Trust](https://ncase.me/trust/) | Reader tests and predicts before seeing the takeaway |

## Why these principles work

- **Structure beats artificial word-per-screen caps:** a page with ~250–280 words/screen organized into
  short prose, cards, tables and coupled diagrams reads more easily and usefully than a 29-words/screen
  page that hides every real detail behind nested accordions and giant vertical padding.
- **Multimedia instruction works best when extraneous clutter is removed, active parts are signalled,
  explanations sit close to the diagram, and the reader controls the pace**
  ([Mayer's principles](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf)).
- **Animation helps when it depicts real change over time and the viewer can pause, step and jump**
  ([Tversky, Morrison & Bétrancourt](https://hci.stanford.edu/courses/cs448b/papers/Tversky_AnimationFacilitate_IJHCS02.pdf));
  uncontrolled autoplay or animated static concepts hurt comprehension.
- **Only a fraction of readers click every control**
  ([Distill: Communicating with Interactive Articles](https://distill.pub/2020/communicating-with-interactive-articles/)),
  so the resting state and visible structure must carry the core truth without requiring clicks.
