# Assessment AI conversation inventory

This inventory covers two verified records from the local Codex session store and one ChatGPT conversation used for assessment planning, implementation guidance, debugging, and verification.

| Tool | Session or source | Repository record | Verified contents |
| --- | --- | --- | --- |
| OpenAI Codex | `rollout-2026-12-11T18-22-57-01a26529-f089-73d2-96e8-96a0bb2978c3.jsonl` | [prompts/codex-main-assessment-session.md](codex-main-assessment-session.md) | Derived from the main local JSONL record. Contains 12 user messages, 53 assistant messages, and 328 tool interactions. |
| OpenAI Codex | `rollout-2026-12-11T19-40-29-01a26570-ef23-7ab3-8e79-01111a33e2d5.jsonl` | [prompts/codex-additional-session.md](codex-additional-session.md) | Contains 43 automatic tool-approval reviews, with 42 allowed and 1 denied. Contains no independent conversation turns. |
| ChatGPT | Assessment planning, implementation guidance, debugging, and verification conversation | [ChatGPT shared conversation](https://chatgpt.com/share/6b1c61c8-3f78-83ee-b530-7a3175a67536) | Public share link supplied. This is a shared conversation link, not a complete account export. |
| OpenAI ImageGen | Built-in venue image generation during the main Codex session | [Main Codex transcript](codex-main-assessment-session.md) | The image and its exact prompt are documented in the [frontend test report](../test-reports/frontend-phase-4.md#image-provenance). |

The original JSONL files remain in their original local location and were left untouched during extraction. Both Markdown transcripts were derived from those local records. No official native Codex export is included.

The ChatGPT shared conversation link provides access to the identified conversation, but it does not establish that every ChatGPT session used during the assessment has been included.

The complete AI conversation-history requirement remains outstanding until all relevant AI sessions are accounted for and their required original exports or permitted share links are included.
