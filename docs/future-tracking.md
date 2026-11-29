# Deferred stock estimation and consumption

The POC uses plain stock levels and optional exact quantities. Neither setup nor daily use requires baselines, percentages, automatic estimates or usage logging.

## Baseline option to revisit

One possible later approach is to use an item's first positive exact reading as its 100% reference, with a user-editable “100% means…” amount. Low / Medium / High could then map to estimated physical quantities. A zero reading would never establish a full reference.

This is a future option, not active behaviour. Before implementing it, decide how to handle stock above the reference, recalibration, arbitrary level mappings and uncertainty. Keep measured totals distinct from generated estimates, and preserve the reference used in each historical reading.

## Consumption rates and reminders

The current history retains timestamps, source/precision, units and explicit addition/usage deltas. Metadata edits do not refresh the stock-check date.

Later rates should compare quantities in compatible units and account for restocking. Corrections and reference changes are not consumption. Rough level changes are uncertain observations, not measured usage. Reminders should use adequate observation history and express uncertainty; the app should not silently decrement stock using an assumed rate.

The existing household total with multiple location tags can remain independent of any future rate model. Phone/native and shared-household sync are separate future decisions.
