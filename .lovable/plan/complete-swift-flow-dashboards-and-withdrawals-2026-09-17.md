# Complete Swift Flow dashboards and withdrawals

## Build
- Finish Settings, Help & support, and Terms of Service pages so every menu item works.
- Replace the floating payout popup with a compact live-activity panel above the client dashboard, continuing each user’s saved sequence without blocking controls.
- Add searchable bank selection with matching suggestions on the withdrawal form.
- Extend withdrawals into a tracked workflow: pending request, admin note, client acknowledgement (“I have paid the fee”), further admin note, approval, and successful completion.
- Add client withdrawal history with clear pending, action-needed, payment-reported, and successful states.
- Add admin pending-withdrawal controls showing the client and payout details, note sending, payment acknowledgement, and approval.
- Add the signed-in person’s photo, name, email, and balance to the admin and client menus.
- Make the registered-users summary open a full member-details view.

## Data and security
- Add withdrawal workflow fields and timestamps through an approved Lovable Cloud migration, retaining user-scoped access and admin-only review controls.
- Keep withdrawal decisions server-validated and notify clients through their transaction history and live updates.

## Verify
- Check all routes and metadata, then test the client and admin experiences at mobile and desktop sizes.
