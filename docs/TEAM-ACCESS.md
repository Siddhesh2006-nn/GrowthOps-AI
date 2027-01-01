# Team access

An owner selects one client, a verified teammate email and one role in Team access. Confirm the address independently. Granting access sends no email. The teammate signs in with their own verified account and opens Team access. Reassigning the same email for that client replaces the earlier role.

| Role | Available actions |
|---|---|
| Report viewer | Read aggregate campaign reports for the selected client. |
| Copy editor | Revise draft or returned copy and submit it for review. |
| Copy reviewer | Approve the submitted version or request changes with feedback. |

An owner can revoke access at any time. This prevents future requests. It cannot recall a copy someone has already seen. Reload after a version conflict and review the latest text before acting again. Keep the editor and reviewer separate if your team needs independent review. An owner can reassign roles.

The server checks the verified identity and current grant for each request. These roles do not share workspace documents, files, contact lists, sending permissions or credentials. The membership and inbox tables have no direct end-user grants.

Apply migration 008 and the dated scoped creative roles migration, then deploy growthops-connections with matching application code. See [live verification](TEST-EVIDENCE.md).
