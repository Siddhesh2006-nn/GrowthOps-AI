# Standalone enquiry forms

Apply migrations through 009 and deploy growthops-connections with both source files. Run qa_social_team.sql and qa_standalone.sql against an isolated test project. Both suites roll back.

A database administrator can register one independent link per client using a verified workspace owner, the existing client ID, its exact business name, kind `standalone`, and a unique campaign_id of `standalone:<client ID>`. The registration is separate from outreach campaigns. Keep the live link and customer records out of source control.

Sign in as the workspace owner. Open **Instagram inbox → Standalone enquiry forms** to open, copy, pause or resume the form. A removed or renamed client makes the form unavailable. Keep the registration in sync after an authorized rename.

A visitor must explicitly request a reply. New contacts appear in **Leads → Refresh leads**. Pricing and consultation score 65 (high intent, unknown budget). Product details and other enquiries score 40 (medium intent, unknown budget). The form does not add marketing contacts or send messages.

Repeat submissions for the same email on that form are acknowledged without a new request. Existing leads for that client retain their details. If the workspace reaches its size limit, the request stays in the inbox as New for manual review. Per-link limits are 20 unique requests per hour and 100 per day.
