# Instagram comment-to-contact-request automation
The free-first flow uses Manychat for eligible Instagram comment keyword/DM automation, then a GrowthOps hosted contact form. This avoids needing the paid Manychat External Request feature or a custom Instagram messaging application. Check your actual plan limits and eligible account permissions.

## Owner setup
1. Sign in to GrowthOps. Add a real client with the business name consenting visitors should see.
2. In Outreach Hub, create an Instagram campaign, choose the keyword, review message copy and approve.
3. Open Instagram inbox. Select Create capture link, review the publication confirmation, then Copy link. It is a public, random-link contact form, not a secret.
4. In the connected Manychat professional-account workspace, create a post/reel comment trigger for the specific keyword and post, followed by the platform-permitted opening DM. Add a reply/button with the capture link after the required interaction. Review and test before activating. The user must request information and explicitly consent on the form.
5. Refresh the private inbox and click Add to leads. Existing client/email leads are not duplicated. The stored consent is for responding to this contact request only; it does not create Gmail/WhatsApp marketing opt-in or permission for bulk Instagram DMs.
6. Pause the form when the campaign ends. No outbound message is sent by GrowthOps.

The public form enforces length/field validation, consent, enabled/approved campaign, maximum 20 new contacts/hour and 100/day/link, email deduplication and a basic honeypot. It does not verify email ownership or prove an Instagram identity. Review suspected spam manually. There is no claim of direct Instagram DM-history sync. For high-volume deployment implement additional anti-abuse verification and retention/deletion controls. Public-facing forms should have the business's real privacy notice as appropriate for its jurisdiction.

## Provider docs
- [Instagram post/reel comment trigger](https://help.manychat.com/en/articles/17741897-instagram-post-and-reel-comments-trigger)
- [Manychat buttons](https://help.manychat.com/en/articles/17741907-buttons)
- [External Request is plan-dependent](https://help.manychat.com/en/articles/17742126-dev-tools-external-request)

## Evidence
Backend deployed; rollback-only live SQL test proved acceptance, duplicate suppression, consent and rate/paused gates. n8n synthetic checks rejected unauthorized access and forged public links, no messages. Actual Manychat account trigger still needs linking/activation and separate authorized test.
