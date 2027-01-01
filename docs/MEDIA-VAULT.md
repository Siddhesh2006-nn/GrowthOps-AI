# Private media vault
Sign in to a verified private workspace, open Media vault, choose a JPEG, PNG, WebP, MP4 or WebM file (maximum 20 MB), confirm ownership/permission and upload. Studio users may explicitly save their assembled video via Save video to vault. Preview, download or permanently delete individually. Demo mode never uploads. No automatic upload, public sharing URL, team access or overwrite.

Migration 007 creates a private immutable bucket and authenticated owner-folder-only insert, read and delete policies. Files have randomized path names; the original sanitized filename is displayed. Each file stays private to the account, fetched using its access token. A private preview uses a local object URL revoked when closed. The newest 100 items are listed. Free-plan storage quotas still apply; delete files when no longer needed.

File limits and path validation are covered in the local JavaScript suite. Live synthetic QA on 1 January 2027 verified authenticated upload, listing, byte-for-byte retrieval, cross-account denial and deletion. The private preview control was not separately inspected in the browser. No test objects remained.
