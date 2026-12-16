# render-view fixture

Synthetic spec folder ("invoice reminders") with a spec view, a decision round of 14 items and a tour of two
fixed commits (`f174a75`..`a3ed724`). Every exhibit type is present. The exhibits are kept in `exhibits/`
because `.views/` ignores itself in git. Run from the repository root:

    mkdir -p specs/render-view-redesign/fixture/.views/exhibits
    cp specs/render-view-redesign/fixture/exhibits/*.json specs/render-view-redesign/fixture/.views/exhibits/
    uv run --no-project python -B skills/render-view/scripts/render_view.py build specs/render-view-redesign/fixture --repo .
    uv run --no-project python -B skills/render-view/scripts/render_view.py check specs/render-view-redesign/fixture

Run the isolated regression checks with `uv run --no-project python -B specs/render-view-redesign/fixture/test_render_view.py`.
Start in Requirements. Pay after day 7, then follow the link to Techspec. Move payment to after
the second check. Follow a source into Read and return with Explore. The selected case should stay
active. Expand the original replay and try both step 2 controls. Read retains the full comparison
and all six eligibility cases.

Continue to the decision round. Compare a void with a payment, then stop the job just before the
send marker is recorded. Respond should still show zero. Follow D4 to the actual decision card.
Answer once and check that the answer survives a trip through Explore and Review.

The tour's first question leads to S2 while Read starts with the original change set. Follow S2,
mark it reviewed and check Review and Respond. Tasks exercises the default layout without a journey.
