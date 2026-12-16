# render-view fixture

Synthetic spec folder ("invoice reminders") with a spec view, a decision round of 14 items and a tour of two
fixed commits (`f174a75`..`a3ed724`). Every exhibit type is present. The exhibits are kept in `exhibits/`
because `.views/` ignores itself in git. Run from the repository root:

    mkdir -p specs/render-view-redesign/fixture/.views/exhibits
    cp specs/render-view-redesign/fixture/exhibits/*.json specs/render-view-redesign/fixture/.views/exhibits/
    uv run --no-project python -B skills/render-view/scripts/render_view.py build specs/render-view-redesign/fixture --repo .
    uv run --no-project python -B skills/render-view/scripts/render_view.py check specs/render-view-redesign/fixture

Run the isolated regression checks with `uv run --no-project python -B specs/render-view-redesign/fixture/test_render_view.py`.
In the built page, try both step 2 controls, expand the replay and follow D1. Switch modes. Check
that the source is readable, the open questions are reachable, and the original decisions remain
untouched. Check a decision answer and a reviewed tour step in Respond. Exercise the task graph,
chart filter, comparison switch, scenario picker and screen preview.
