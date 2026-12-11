# Proposed commit and submission plan

The repository is on `main` with zero commits. The groups below are proposed snapshots of work already in the working tree. The chronological RED and GREEN results remain in the phase reports.

Use the author identity supplied for this assessment, `S M Fazlur Rahman <smfazlurrahman2026@gmail.com>`. Use the following user-supplied trailer on each proposed AI-assisted commit. It is a proposed attribution address and has not been independently verified as an official Codex address.

```text
Co-authored-by: OpenAI Codex <AI@users.noreply.github.com>
```

| Number | Suggested commit message | Files to include | AI trailer and grouping |
| --- | --- | --- | --- |
| 1 | `chore: initialize assessment workspace` | `package.json`, `package-lock.json`, `backend/package.json`, `frontend/package.json`, `.gitignore`, `.prettierignore`, `eslint.config.mjs`, and the original `assessment/Incubyte_Assessment.pdf.pdf` | Codex. Establish the shared tooling, locked dependencies, and assessment source. |
| 2 | `feat(backend): implement event booking API` | `backend/src/`, `backend/tests/`, `backend/scripts/`, `backend/.env.example`, `backend/jest.config.cjs`, and `backend/tsconfig.json` | Codex. Keep the API, Atlas tooling, business rules, and their tests together. |
| 3 | `feat(frontend): implement ticket booking app` | `frontend/src/`, `frontend/public/`, `frontend/index.html`, `frontend/tsconfig.json`, and `frontend/vite.config.ts` | Codex. Keep the application, styles, venue asset, and tests together. ImageGen provenance is documented in the frontend report. |
| 4 | `docs: add assessment evidence and submission guide` | `README.md`, `SETUP.md`, `backend/API.md`, `ASSESSMENT-CHECKLIST.md`, `screenshots/`, `test-reports/`, and `prompts/` including all confirmed original exports or allowed links | Codex. Keep the reproducibility instructions, project audit, screenshots, and AI evidence together. Include ChatGPT or other AI co-authors where the work and attribution details are confirmed. |

Before staging, confirm the actual contribution of ChatGPT and any additional AI tools against the conversation inventory. Use the assessment's two empty lines before the trailer and the real commit dates. The goal is to preserve genuine chronology from here and retain the observed earlier TDD results in the reports.

Stage explicit paths for each group after approval. Review `git diff --cached --name-status`, review the staged text and binary file list, and scan the staged files for private environment files, Atlas credentials, JWT signing secrets, and generated output. The original PDF keeps its current filename. The existing `.qodo` directories are empty and stay in the local workspace.

## Submission options after approval

The author selected the public GitHub repository route. Approval to create commits or publish is still pending.

- For the public repository option, push the reviewed history to the approved public GitHub repository and confirm its link and visibility before handing it over.
- For the Git bundle option, run the following commands from the repository root after all approved files are committed. Use the actual upload link supplied by Incubyte.

```powershell
git bundle create "S M Fazlur Rahman.bundle" --all
git bundle verify "S M Fazlur Rahman.bundle"
```
