# LinkedIn portfolio draft — GrowthOps AI

Built GrowthOps AI, a multi-client marketing agency operations platform that brings campaign data, creative review, lead qualification and permission-based outreach into a single workspace.

The problem: agencies often jump between spreadsheets, messaging tools and ad creative approvals, making campaign performance and follow-up difficult to track.

What I built:
- A client-aware dashboard with CSV imports, spend, ROAS, CPL and performance alerts, including separate INR and USD reporting.
- A product-image Creative Studio that uses Hugging Face Wan 2.2 Fast to generate four real AI-motion scenes and assemble a vertical, captioned UGC-style product ad, with versioned human approvals. No local GPU required for the verified hosted path.
- An Outreach Hub for opt-in Gmail campaigns, Twilio WhatsApp Sandbox tests and an Instagram comment-trigger setup brief for Manychat.
- Secure Supabase owner controls and published n8n delivery workers that use short-lived one-time dispatch tickets.

Proof of work: 57 JavaScript tests and 3 Python tests passed, five real n8n security assertions passed, and I verified an actual 19.76-second AI-rendered product ad from the deployed Studio. A rollback-only Supabase RLS test verified database owner isolation. One authorized WhatsApp Sandbox QA message reached read status and one authorized Gmail test was independently verified in the owner inbox; no bulk campaign messages were sent. The follow-up release verified free local Kokoro AI narration with a 20-second narrated ad. Dual-reference generation is implemented with a human-reviewed combined-image path, but the hosted GPU runtime rejected the live reference tests. The core public demo is live; Verified owner sign-in and matching Gmail sender configuration are complete. The approved-template WhatsApp gateway is now configured for the verified owner’s single joined Sandbox device; the actual private dashboard approved-template test reached read status and was reconciled independently against Twilio. Instagram partner connection remains unverified. No bulk campaign was sent.

Live demo: https://growthops-ai-gules.vercel.app/
GitHub (full source, blueprint, workflows, screenshots, test evidence): https://github.com/Siddhesh2006-nn/GrowthOps-AI
Actual AI-motion ad: https://github.com/Siddhesh2006-nn/GrowthOps-AI/blob/main/docs/evidence/growthops-narrated-ugc-portfolio.mp4
Video walkthrough: https://github.com/Siddhesh2006-nn/GrowthOps-AI/blob/main/docs/growthops-v3-walkthrough.mp4
Workflow screenshots: https://github.com/Siddhesh2006-nn/GrowthOps-AI/blob/main/workflows/README.md

#AIAutomation #n8n #Supabase #MarketingAutomation #FullStackDevelopment #UGC #Portfolio

Attach docs/evidence/growthops-narrated-ugc-portfolio.mp4 as the primary post media; the live screenshot is docs/screenshots/growthops-narrated-ad-proof.jpg. Use the original images under docs/screenshots/v3-*.jpg for a separate image carousel if the publishing interface does not support mixed video and photo attachments. This is a draft, not a published LinkedIn post
