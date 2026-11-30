# Interactive Studio previews

Start with the app's main task, the people who can perform it, and the states the contract enforces. Build the core workflow in native HTML, CSS, and JavaScript. The preview is an in-memory simulation. Label demo roles and keep preview state and controls aligned with the contract's rules.

- Put the main action and the current result in view together. Give record-based apps a workspace with an action panel and a record list or detail panel. Stack the panels on a phone. Use spacing, readable type, and a clear primary action. Let the app's own name and workflow set the visual tone.
- Make switches change the interface. Show the selected role, bring its actions forward, and retain the relevant records when switching roles. Give every visible action a real outcome. Use native controls with labels, keyboard focus, and a visible selected state. Explain a disabled action if the reason would be unclear.
- Render the meaningful states, starting with empty and ready. Keep the record, counts, or progress in sync after a successful action. Put errors next to the affected field and announce state changes with a concise live status. Preserve valid input when an action is rejected.
- Use restrained transitions for a real change such as a newly selected role or a confirmed record. Respect reduced-motion preferences. Keep forms usable at narrow widths. Verify a successful path and a denied or already-completed action from the preview's state and event handlers before calling the build tool.

For a delivery receipt app, let the shop owner assign an order and select its receipt. Show a compact progression from Awaiting confirmation to Confirmed. Switch to the assigned customer to confirm the delivery and update the timestamp. Keep the confirmed receipt visible and locked, and show why another customer cannot confirm it. The active controls should change with the role and receipt status.
